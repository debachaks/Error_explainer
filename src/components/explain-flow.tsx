"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { MAX_ERROR_CHARS, USER_TYPES, type UserTypeId } from "@/lib/config";
import { SAMPLE_ERRORS } from "@/lib/samples";
import { findSecret } from "@/lib/secrets";
import { setAnswering } from "@/lib/step-store";
import { AnswerMarkdown } from "./answer-markdown";

type Rating = "solved" | "understood";

const HINTS: Record<UserTypeId, string> = {
  junior: "A year or two in. Still meeting a lot of errors for the first time.",
  senior: "You know the stack. You just need it working.",
  student: "Taking a course or teaching yourself.",
};

const TYPE_KEY = "ee_user_type";

// The last chosen user type, remembered in localStorage (null on the server).
function useSavedType(): UserTypeId | null {
  const saved = useSyncExternalStore(
    (cb) => {
      window.addEventListener("storage", cb);
      return () => window.removeEventListener("storage", cb);
    },
    () => window.localStorage.getItem(TYPE_KEY),
    () => null,
  );
  return USER_TYPES.some((t) => t.id === saved) ? (saved as UserTypeId) : null;
}

export function ExplainFlow({ showDemoButton }: { showDemoButton: boolean }) {
  const savedType = useSavedType();
  const [chosen, setChosen] = useState<UserTypeId | null>(null);
  const type = chosen ?? savedType;
  const [paste, setPaste] = useState("");
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [answer, setAnswer] = useState<{ text: string; asked: string; version: string | null } | null>(null);
  const [rated, setRated] = useState<Set<Rating>>(new Set());

  useEffect(() => () => setAnswering(false), []);

  useEffect(() => setAnswering(answer !== null), [answer]);

  function pick(id: UserTypeId) {
    setChosen(id);
    window.localStorage.setItem(TYPE_KEY, id);
  }

  async function explain() {
    setProblem(null);
    if (!type) return setProblem("Pick which of these describes you best.");
    const text = paste.trim();
    if (text.length < 8) return setProblem("Paste an error message first.");
    const secret = findSecret(text);
    if (secret) return setProblem(`That looks like it contains ${secret}. Remove it before sending (and rotate it if it was real).`);

    setPending(true);
    try {
      const res = await fetch("/api/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userType: type, error: text }),
      });
      const data = (await res.json()) as { answer?: string; error?: string; version?: string };
      if (!res.ok || !data.answer) throw new Error(data.error ?? "Something went wrong. Try again.");
      setAnswer({ text: data.answer, asked: text, version: data.version ?? null });
      setRated(new Set());
      window.scrollTo(0, 0);
    } catch (err) {
      setProblem(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setPending(false);
    }
  }

  function rate(kind: Rating) {
    if (!type || rated.has(kind)) return;
    setRated((r) => new Set(r).add(kind));
    void fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userType: type, kind }),
    }).catch(() => undefined);
  }

  function another() {
    setAnswer(null);
    setPaste("");
    setProblem(null);
    window.scrollTo(0, 0);
  }

  if (answer) {
    const first = rated.has("solved") ? "This solved it" : rated.has("understood") ? "I understand why now" : null;
    return (
      <div data-screen-label="02 Answer" className="mx-auto flex max-w-[820px] flex-col gap-6">
        <div className="flex flex-col gap-2">
          <Eyebrow>You pasted</Eyebrow>
          <div className="max-h-56 overflow-auto rounded-[10px] bg-sunk px-[18px] py-3.5 font-mono text-[13px] leading-relaxed whitespace-pre-wrap text-bad">
            {answer.asked}
          </div>
        </div>

        <div className="flex flex-col gap-5 rounded-[14px] border border-line bg-card p-5 shadow-[0_4px_12px_-2px_rgba(40,33,25,.08)] sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="persona-ring h-[26px] w-[26px] rounded-full" />
              <span className="text-sm font-semibold">Error Explainer</span>
            </div>
            {answer.version && (
              <span className="rounded-full bg-night px-2 py-[3px] font-mono text-[11px] font-medium text-paper">
                presenter only · {answer.version}
              </span>
            )}
          </div>
          <AnswerMarkdown markdown={answer.text} />
        </div>

        {first === null ? (
          <div className="flex flex-col gap-3">
            <div className="text-sm text-muted">Did this help?</div>
            <div className="flex flex-wrap gap-3">
              <RateButton onClick={() => rate("solved")}>This solved it</RateButton>
              <RateButton onClick={() => rate("understood")}>I understand why now</RateButton>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[10px] border border-ok-line bg-ok-soft px-[18px] py-3.5">
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium text-ok">Thanks. You said “{first}”.</span>
              {rated.size === 1 && (
                <button
                  type="button"
                  onClick={() => rate(rated.has("solved") ? "understood" : "solved")}
                  className="cursor-pointer self-start border-0 bg-transparent p-0 text-left text-[13px] text-ok underline decoration-ok-line underline-offset-2"
                >
                  {rated.has("solved") ? "And I understand why now" : "And this solved it"}
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={another}
                className="cursor-pointer rounded-md border border-line-strong bg-card px-4 py-[9px] text-[13px] font-semibold text-ink hover:bg-hover"
              >
                Try another error
              </button>
              <Link
                href="/predictions"
                className="rounded-md bg-ink px-4 py-[9px] text-[13px] font-semibold text-paper no-underline hover:bg-night-3 hover:text-paper hover:no-underline"
              >
                See the experiment →
              </Link>
            </div>
          </div>
        )}
        {first === null && (
          <button
            type="button"
            onClick={another}
            className="cursor-pointer self-start border-0 bg-transparent p-0 text-[13px] text-faint hover:text-muted"
          >
            Neither. Try another error
          </button>
        )}
      </div>
    );
  }

  return (
    <div data-screen-label="01 Start" className="mx-auto flex max-w-[820px] flex-col gap-8">
      <div className="flex flex-col gap-2.5">
        <h1 className="m-0 font-display text-[32px] leading-[1.1] font-extrabold tracking-[-0.02em] text-pretty sm:text-[40px]">
          Paste an error. Get it fixed.
        </h1>
        <p className="m-0 text-base leading-normal text-muted text-pretty">
          Tell us a little about yourself so the answer fits how you work.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <Eyebrow>I&apos;m a…</Eyebrow>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3" role="radiogroup">
          {USER_TYPES.map((t) => {
            const sel = t.id === type;
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={sel}
                onClick={() => pick(t.id)}
                className={`flex cursor-pointer flex-col gap-1.5 rounded-[10px] border-[1.5px] bg-card p-[18px] text-left font-[inherit] ${
                  sel ? "border-brand shadow-[0_0_0_3px_rgba(236,10,120,.14)]" : "border-line hover:border-line-strong"
                }`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="text-base font-semibold text-ink">{t.label}</span>
                  <span
                    className={`box-border h-[18px] w-[18px] shrink-0 rounded-full ${
                      sel ? "border-[5px] border-brand" : "border-[1.5px] border-line-strong"
                    }`}
                  />
                </span>
                <span className="text-[13px] leading-[1.45] text-muted">{HINTS[t.id]}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        <Eyebrow>Your error</Eyebrow>
        <textarea
          value={paste}
          onChange={(e) => setPaste(e.target.value.slice(0, MAX_ERROR_CHARS))}
          placeholder="Paste the error message and any code around it"
          spellCheck={false}
          className="focus-brand box-border min-h-[260px] w-full resize-y rounded-[10px] border border-line-strong bg-card px-5 py-[18px] font-mono text-sm leading-relaxed text-ink"
        />
        <div className="flex items-center gap-2 text-[13px] text-warn">
          <span className="h-1.5 w-1.5 rounded-full bg-warn-dot" />
          Don&apos;t paste passwords or secret keys.
        </div>
        {showDemoButton && <SamplePicker onPick={setPaste} />}
      </div>

      {problem && (
        <div role="alert" className="rounded-[10px] border border-[#F3C9C2] bg-bad-soft px-4 py-3 text-sm text-bad">
          {problem}
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={explain}
          disabled={pending}
          className="cursor-pointer rounded-lg border-0 bg-brand px-[22px] py-[13px] text-[15px] font-semibold text-white hover:bg-brand-dark disabled:cursor-wait disabled:opacity-70"
        >
          {pending ? "Explaining…" : "Explain this error"}
        </button>
      </div>
    </div>
  );
}

const SAMPLES_SHOWN = 8;

// "No error handy? Try:" — the first few samples, the rest behind "More", and
// "Surprise me" for a random one the person hasn't tried yet this visit.
function SamplePicker({ onPick }: { onPick: (text: string) => void }) {
  const [expanded, setExpanded] = useState(false);
  const [tried, setTried] = useState<Set<string>>(new Set());
  const visible = expanded ? SAMPLE_ERRORS : SAMPLE_ERRORS.slice(0, SAMPLES_SHOWN);
  const hidden = SAMPLE_ERRORS.length - SAMPLES_SHOWN;

  function pick(label: string, text: string) {
    setTried((t) => new Set(t).add(label));
    onPick(text);
  }

  function surprise() {
    const fresh = SAMPLE_ERRORS.filter((s) => !tried.has(s.label));
    const pool = fresh.length > 0 ? fresh : SAMPLE_ERRORS;
    const s = pool[Math.floor(Math.random() * pool.length)];
    pick(s.label, s.text);
  }

  const base = "cursor-pointer rounded-full border px-2.5 py-1 font-mono text-[11px]";
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-faint">
      <span>No error handy? Try:</span>
      <button type="button" onClick={surprise} className={`${base} border-brand/40 bg-brand-soft text-brand-ink hover:border-brand`}>
        Surprise me
      </button>
      {visible.map((s) => (
        <button
          key={s.label}
          type="button"
          onClick={() => pick(s.label, s.text)}
          className={`${base} border-line hover:border-line-strong hover:text-ink ${
            tried.has(s.label) ? "bg-sunk text-faint" : "bg-card text-muted"
          }`}
        >
          {s.label}
        </button>
      ))}
      {hidden > 0 && (
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="cursor-pointer border-0 bg-transparent px-1 py-1 text-[12px] font-medium text-muted underline decoration-line-strong underline-offset-2 hover:text-ink"
        >
          {expanded ? "Fewer" : `${hidden} more`}
        </button>
      )}
    </div>
  );
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <div className="text-xs font-medium tracking-[0.04em] text-faint uppercase">{children}</div>;
}

function RateButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="cursor-pointer rounded-lg border border-line-strong bg-card px-5 py-[13px] text-[15px] font-semibold text-ink hover:border-brand hover:text-brand-ink"
    >
      {children}
    </button>
  );
}
