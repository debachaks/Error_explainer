"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { FLAGSMITH_MIN_IDENTITIES_PER_VARIANT } from "@/lib/config";

export interface BoardRow {
  type: string;
  label: string;
  fixRate: number | null;
  whyRate: number | null;
  fixN: number;
  whyN: number;
  kind: "winner" | "too_close" | "collecting" | "no_data";
  winner: "control" | "explain_why" | null;
  chance: number | null;
  leader: string | null;
  preliminary: boolean;
  guess: string | null;
  mark: "right" | "wrong" | "none";
}

interface Props {
  rows: BoardRow[];
  headline: { who: string; version: string; isWhy: boolean }[];
  totalDevelopers: number;
  asOf: string | null;
  simulation?: boolean;
}

const DURATION = 6000;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => 1 - Math.pow(1 - clamp(v), 3);
const back = (v: number) => {
  v = clamp(v);
  const c = 1.7;
  return 1 + (c + 1) * Math.pow(v - 1, 3) + c * Math.pow(v - 1, 2);
};

export function RevealBoard({ rows, headline, totalDevelopers, asOf, simulation = false }: Props) {
  const [t, setT] = useState(0);
  const raf = useRef(0);

  // Every setState happens inside an animation frame, never synchronously in
  // the effect. Reduced motion (or a hidden tab) jumps straight to the end.
  const play = useCallback(() => {
    cancelAnimationFrame(raf.current);
    const skip = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    const tick = () => {
      const now = skip ? DURATION : performance.now() - start;
      setT(now);
      if (now < DURATION) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }, []);

  useEffect(() => {
    play();
    return () => cancelAnimationFrame(raf.current);
  }, [play]);

  const hp = ease((t - 4300) / 700);
  const waitOp = 1 - ease((t - 4100) / 300);

  return (
    <div
      data-screen-label="04 Reveal"
      className="flex flex-col gap-9 rounded-[20px] bg-night p-6 text-paper sm:p-12"
    >
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div className="flex max-w-[760px] flex-col gap-3.5">
          <div className="font-mono text-[13px] font-medium text-night-faint">
            {simulation ? (
              <span className="mr-1 rounded bg-why px-1.5 py-0.5 font-sans text-[11px] font-bold tracking-[0.06em] text-white uppercase">
                Simulation
              </span>
            ) : null}
            Based on {totalDevelopers}{" "}
            {simulation
              ? totalDevelopers === 1
                ? "simulated rater"
                : "simulated raters"
              : totalDevelopers === 1
                ? "real developer"
                : "real developers"}{" "}
            in the experiment
            {asOf ? ` · Flagsmith results as of ${new Date(asOf).toUTCString().slice(5, 22)} UTC` : ""}.
          </div>
          <div className="relative">
            <h1
              className="m-0 font-display text-[32px] leading-[1.1] font-extrabold tracking-[-0.02em] text-balance sm:text-[44px]"
              style={{ opacity: hp, transform: `translateY(${(1 - hp) * 12}px)` }}
            >
              {headline.length === 0
                ? "No group has a clear winner yet."
                : headline.map((h, i) => (
                    <span key={h.who}>
                      {i > 0 && " "}
                      {h.who} chose <span className={h.isWhy ? "text-why-bar" : "text-fix-bar"}>{h.version}</span>.
                    </span>
                  ))}
            </h1>
            <div
              aria-hidden
              className="absolute top-0 left-0 font-display text-[32px] leading-[1.1] font-extrabold tracking-[-0.02em] text-muted sm:text-[44px]"
              style={{ opacity: waitOp }}
            >
              The results are in…
            </div>
          </div>
        </div>
        <div className="flex items-center gap-4 text-[13px] text-night-text">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[3px] bg-fix-bar" />
            Just the fix
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[3px] bg-why-bar" />
            Explain why
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-3.5">
        {rows.map((r, i) => (
          <Row key={r.type} r={r} t={t} s0={500 + i * 1150} who={simulation ? "simulated raters" : "developers"} />
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={play}
          className="cursor-pointer rounded-md border border-night-3 bg-transparent px-3.5 py-[9px] text-[13px] font-medium text-night-text hover:bg-night-2"
        >
          ↺ Replay reveal
        </button>
        <Link
          href={simulation ? "/simulation/ship" : "/ship"}
          className="rounded-lg bg-brand px-5 py-3 text-[15px] font-semibold text-white no-underline hover:bg-brand-dark hover:text-white hover:no-underline"
        >
          Ship the winners →
        </Link>
      </div>
    </div>
  );
}

function Row({ r, t, s0, who }: { r: BoardRow; t: number; s0: number; who: string }) {
  const pIn = ease((t - s0) / 400);
  const pBar = ease((t - s0 - 200) / 800);
  const pCh = ease((t - s0 - 500) / 900);
  const vOp = clamp((t - s0 - 1450) / 200);
  const vS = 0.6 + 0.4 * back((t - s0 - 1450) / 380);
  const mOp = clamp((t - s0 - 1800) / 300);
  const fix = r.fixRate ?? 0;
  const why = r.whyRate ?? 0;
  const chance = r.chance ?? 0;
  const minN = Math.min(r.fixN, r.whyN);

  return (
    <div
      className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] items-center gap-7 rounded-[14px] border border-night-3 bg-night-2 px-7 py-[26px]"
      style={{ opacity: pIn, transform: `translateY(${(1 - pIn) * 16}px)` }}
    >
      <div className="flex flex-col gap-3.5">
        <div className="text-[17px] font-semibold">{r.label}</div>
        <div className="flex flex-col gap-2">
          <div className="text-xs text-night-faint">“This solved it”</div>
          <Bar width={fix * pBar} value={r.fixRate === null ? "–" : `${Math.round(fix * pBar)}%`} color="bg-fix-bar" n={r.fixN} label="Just the fix" who={who} />
          <Bar width={why * pBar} value={r.whyRate === null ? "–" : `${Math.round(why * pBar)}%`} color="bg-why-bar" n={r.whyN} label="Explain why" who={who} />
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-[40px] leading-none font-semibold tracking-[-0.03em] tabular-nums">
            {r.chance === null ? "–" : `${Math.round(chance * pCh)}%`}
          </span>
          <span className="text-[13px] text-night-text">
            {r.leader ? `chance ${r.leader} wins` : "no data yet"}
            {r.preliminary && <span className="ml-1.5 text-night-faint">(preliminary)</span>}
          </span>
        </div>
        <div className="relative h-2 rounded-full bg-night-3">
          <div
            className={`absolute top-0 bottom-0 left-0 rounded-full ${r.preliminary ? "bg-night-faint" : "bg-paper"}`}
            style={{ width: `${chance * pCh}%` }}
          />
          <div className="absolute -top-[5px] -bottom-[5px] left-[95%] w-0.5 bg-brand" />
        </div>
        <div className="text-right font-mono text-[11px] font-medium text-night-faint">
          {r.kind === "collecting"
            ? `${minN}/${FLAGSMITH_MIN_IDENTITIES_PER_VARIANT} per version before Flagsmith decides`
            : "95% needed to win"}
        </div>
      </div>

      <div className="flex flex-col items-start gap-3">
        <div style={{ opacity: vOp, transform: `scale(${vS})`, transformOrigin: "left center" }}>
          {r.kind === "winner" && r.winner === "control" && (
            <div className="rounded-lg bg-fix-bar px-4 py-[9px] text-[17px] font-bold text-ink">Just the fix wins</div>
          )}
          {r.kind === "winner" && r.winner === "explain_why" && (
            <div className="rounded-lg bg-why-bar px-4 py-[9px] text-[17px] font-bold text-ink">Explain why wins</div>
          )}
          {r.kind === "too_close" && (
            <div className="rounded-lg border-[1.5px] border-faint px-[15px] py-2 text-[17px] font-bold text-line">Too close to call</div>
          )}
          {(r.kind === "collecting" || r.kind === "no_data") && (
            <div className="rounded-lg border-[1.5px] border-dashed border-faint px-[15px] py-2 text-[17px] font-bold text-night-text">
              {r.kind === "collecting" ? "Not enough data yet" : "Not started"}
            </div>
          )}
        </div>
        <div className="flex items-center gap-2.5 text-[13px] text-night-text" style={{ opacity: mOp }}>
          {r.mark === "right" && (
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#16A34A] text-sm font-bold text-white">✓</span>
          )}
          {r.mark === "wrong" && (
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#DC2626] text-sm font-bold text-white">✗</span>
          )}
          {r.mark === "none" && (
            <span className="box-border flex h-6 w-6 items-center justify-center rounded-full border-[1.5px] border-faint text-sm font-bold text-night-faint">
              –
            </span>
          )}
          <span>
            {r.guess ? `Persona guessed ${r.guess}` : "No persona prediction"} ·{" "}
            {r.mark === "right" ? "right" : r.mark === "wrong" ? "wrong" : "no verdict yet"}
          </span>
        </div>
      </div>
    </div>
  );
}

// One version's solve rate, with its real head count against Flagsmith's
// 50-per-version floor ("38 of 50 developers") until the floor is reached.
function Bar({
  width,
  value,
  color,
  n,
  label,
  who,
}: {
  width: number;
  value: string;
  color: string;
  n: number;
  label: string;
  who: string;
}) {
  const floor = FLAGSMITH_MIN_IDENTITIES_PER_VARIANT;
  const count = n >= floor ? `${n} ${who}` : `${n} of ${floor} ${who}`;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2.5">
        <div className="h-3.5 flex-1 overflow-hidden rounded bg-night-3">
          <div className={`h-full rounded ${color}`} style={{ width: `${width}%` }} />
        </div>
        <span className="w-11 text-right font-mono text-[15px] font-semibold tabular-nums">{value}</span>
      </div>
      <span className="font-mono text-[11px] text-night-faint">
        {label} · {count}
      </span>
    </div>
  );
}
