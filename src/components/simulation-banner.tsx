import Link from "next/link";

// Shown at the top of every simulation screen. The wording is deliberate:
// nothing on these screens came from real developers.
export function SimulationBanner() {
  return (
    <div
      role="note"
      className="flex flex-wrap items-start justify-between gap-3 rounded-[12px] border-[1.5px] border-dashed border-why bg-why-soft px-5 py-4"
    >
      <div className="flex max-w-[760px] flex-col gap-1">
        <span className="flex items-center gap-2 text-[13px] font-bold tracking-[0.06em] text-why uppercase">
          <span className="rounded bg-why px-1.5 py-0.5 text-[11px] text-white">Simulation</span>
          Simulated raters, not real developers
        </span>
        <span className="text-[13px] leading-relaxed text-body">
          These numbers come from a script whose solve rates we chose (<code className="font-mono">scripts/simulate.ts</code>), sent to a
          separate Flagsmith environment. They show the pipeline working end to end and say nothing about real developers.
        </span>
      </div>
      <Link href="/reveal" className="self-center text-[13px] font-semibold text-why no-underline hover:underline">
        See the real experiment →
      </Link>
    </div>
  );
}
