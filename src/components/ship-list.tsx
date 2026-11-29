"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { approveSuggestion } from "@/app/ship/actions";

export interface ShipItem {
  type: string;
  label: string;
  title: string;
  reason: string;
  action: string;
  approvable: boolean;
}

export function ShipList({
  items,
  canApprove,
  mode = "live",
}: {
  items: ShipItem[];
  canApprove: boolean;
  mode?: "live" | "simulation";
}) {
  const [done, setDone] = useState<Record<string, { ok: boolean; note: string }>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();
  const finished = items.filter((i) => done[i.type]?.ok || i.action === "shipped").length;

  return (
    <div className="flex flex-col overflow-hidden rounded-[14px] border border-line bg-card">
      {items.map((s) => {
        const result = done[s.type];
        const cta = s.approvable ? "Approve" : s.action === "keep_testing" || s.action === "collecting" ? "Approve: keep testing" : null;
        return (
          <div key={s.type} className="flex flex-wrap items-center justify-between gap-5 border-b border-line px-6 py-[22px]">
            <div className="flex min-w-[260px] flex-1 flex-col gap-1.5">
              <span className="text-xs font-medium text-faint">{s.label}</span>
              <span className="text-base font-semibold">{s.title}</span>
              <span className="text-sm leading-normal text-muted text-pretty">{s.reason}</span>
            </div>
            {s.action === "shipped" ? (
              <Approved note="Already live through Flagsmith" />
            ) : result?.ok ? (
              <Approved note={result.note} />
            ) : cta ? (
              <div className="flex flex-col items-end gap-1">
                <button
                  type="button"
                  disabled={!canApprove || busy !== null}
                  title={canApprove ? undefined : "Only the presenter can approve"}
                  onClick={() => {
                    setBusy(s.type);
                    start(async () => {
                      const res = await approveSuggestion(s.type, mode);
                      setDone((d) => ({ ...d, [s.type]: res }));
                      setBusy(null);
                    });
                  }}
                  className="cursor-pointer rounded-lg border-0 bg-ink px-5 py-2.5 text-sm font-semibold text-paper hover:bg-night-3 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy === s.type ? "Applying…" : cta}
                </button>
                {result && !result.ok && <span className="max-w-[260px] text-right text-xs text-bad">{result.note}</span>}
              </div>
            ) : null}
          </div>
        );
      })}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-sunk px-6 py-3.5 text-[13px] text-muted">
        <span>
          {finished} of {items.length} live · changes go live through Flagsmith
          {mode === "simulation" && " (Simulation environment)"}
          {!canApprove && " · view only"}
        </span>
        <Link
          href={mode === "simulation" ? "/simulation/takeaway" : "/takeaway"}
          className="rounded-md bg-brand px-4 py-[9px] text-[13px] font-semibold text-white no-underline hover:bg-brand-dark hover:text-white hover:no-underline"
        >
          Takeaway →
        </Link>
      </div>
    </div>
  );
}

function Approved({ note }: { note: string }) {
  return (
    <div className="flex flex-col items-end gap-1">
      <span className="rounded-full border border-ok-line bg-ok-soft px-3 py-1.5 text-[13px] font-semibold text-ok">✓ Approved</span>
      <span className="text-xs text-faint">{note}</span>
    </div>
  );
}
