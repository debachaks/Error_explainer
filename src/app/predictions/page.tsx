import { Suspense } from "react";
import { LockIcon, Eyebrow, PageTitle, PrimaryLink, VersionChip, Notice } from "@/components/ui";
import { PREDICTIONS_HISTORY_URL, VARIANTS, formatStamp, userTypeLabel } from "@/lib/config";
import { loadPredictions } from "@/lib/predictions";
import { canSeeResults } from "@/lib/presenter";
import { DISPLAY_ORDER, INITIALS } from "@/lib/reveal-data";

export const metadata = { title: "Predictions · Error Explainer" };

export default function PredictionsPage() {
  return (
    <div data-screen-label="03 Predictions" className="flex flex-col gap-8">
      <div className="flex max-w-[720px] flex-col gap-2.5">
        <Eyebrow tone="why">Before any results</Eyebrow>
        <PageTitle>Three AI personas guessed which answer each kind of developer would prefer.</PageTitle>
        <p className="m-0 text-base leading-normal text-muted text-pretty">
          Every developer gets one of two answers at random: <b className="text-fix">Just the fix</b> (corrected code
          straight away) or <b className="text-why">Explain why</b> (the cause, then the fix).
        </p>
      </div>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-[14px] bg-sunk" />}>
        <Personas />
      </Suspense>
    </div>
  );
}

async function Personas() {
  const [record, open] = await Promise.all([loadPredictions(), canSeeResults()]);
  if (!record) {
    return (
      <Notice title="No predictions yet">
        Run <code className="font-mono">pnpm predict</code> and commit <code className="font-mono">predictions.json</code>{" "}
        before sharing the app.
      </Notice>
    );
  }
  return (
    <>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-4">
        {DISPLAY_ORDER.map((type) => {
          const p = record.predictions[type];
          const isWhy = p?.pick === VARIANTS.explain.key;
          return (
            <div key={type} className="flex flex-col gap-[18px] rounded-[14px] border border-line bg-card p-6">
              <div className="flex items-center gap-3">
                <div className="persona-ring box-border h-11 w-11 rounded-full p-0.5">
                  <div className="flex h-full w-full items-center justify-center rounded-full bg-why-tint text-sm font-bold text-why">
                    {INITIALS[type]}
                  </div>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-medium tracking-[0.04em] text-faint uppercase">AI persona</span>
                  <span className="text-[15px] font-semibold">{userTypeLabel(type)}</span>
                </div>
              </div>
              {open && p ? (
                <>
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[13px] text-muted">Predicts</span>
                    <VersionChip isWhy={isWhy}>{isWhy ? VARIANTS.explain.label : VARIANTS.control.label}</VersionChip>
                  </div>
                  <p className="m-0 text-[15px] leading-normal text-body text-pretty">“{p.reason}”</p>
                </>
              ) : (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[13px] text-muted">Predicts</span>
                  <span className="self-start rounded-full bg-chip px-3 py-[5px] text-[15px] font-semibold text-faint">
                    Sealed
                  </span>
                  <p className="m-0 text-[13px] leading-normal text-faint">
                    Hidden until ratings close, so it can&apos;t sway anyone.
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[10px] border-[1.5px] border-dashed border-night-faint bg-sunk px-5 py-4">
        <div className="flex items-center gap-3">
          <LockIcon />
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold">Predictions locked</span>
            <a href={PREDICTIONS_HISTORY_URL} target="_blank" rel="noreferrer" className="font-mono text-[13px] font-medium text-muted">
              Committed before any ratings · {formatStamp(record.generated_at)}
            </a>
          </div>
        </div>
        {open ? (
          <PrimaryLink href="/reveal">Reveal the results</PrimaryLink>
        ) : (
          <span className="text-[13px] text-muted">The reveal opens when ratings close.</span>
        )}
      </div>
    </>
  );
}
