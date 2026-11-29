import Link from "next/link";
import { Suspense } from "react";
import { Notice } from "@/components/ui";
import { canSeeResults } from "@/lib/presenter";
import { loadReveal } from "@/lib/reveal-data";

export const metadata = { title: "Takeaway · Error Explainer" };

const SHORT: Record<string, string> = { senior: "Senior", junior: "Junior", student: "Student" };

export default function TakeawayPage() {
  return (
    <Suspense fallback={<div className="mx-auto h-80 max-w-[860px] animate-pulse rounded-[20px] bg-sunk" />}>
      <Takeaway />
    </Suspense>
  );
}

async function Takeaway() {
  if (!(await canSeeResults())) return <Notice title="The takeaway comes after the reveal" />;
  const data = await loadReveal();
  if (!data.configured || data.error) return <Notice title="Results unavailable">{data.error ?? "Flagsmith is not connected."}</Notice>;

  const judged = data.rows.filter((r) => r.mark !== "none");
  const right = judged.filter((r) => r.mark === "right").length;
  const headline =
    judged.length === 0
      ? "No verdicts yet."
      : `AI personas got ${right} of ${judged.length} right.`;
  const sub =
    judged.length === 0
      ? "Real developers are still rating. The personas have to wait like everyone else."
      : right === judged.length
        ? "They called it, but only real developers could prove it."
        : "Don't replace real user testing yet.";

  return (
    <div data-screen-label="06 Takeaway" className="flex flex-col items-center gap-7 py-14 text-center">
      <div className="flex flex-wrap justify-center gap-2.5">
        {data.rows.map((r) => (
          <span
            key={r.type}
            className={`flex items-center gap-2 rounded-full px-3.5 py-[7px] text-sm font-semibold ${
              r.mark === "right" ? "bg-ok-soft text-ok" : r.mark === "wrong" ? "bg-bad-soft text-bad" : "bg-chip text-muted"
            }`}
          >
            {r.mark === "right" ? "✓" : r.mark === "wrong" ? "✗" : "–"} {SHORT[r.type]}
          </span>
        ))}
      </div>
      <h1 className="m-0 max-w-[860px] font-display text-[40px] leading-[1.05] font-extrabold tracking-[-0.03em] text-balance sm:text-[64px]">
        {headline}
      </h1>
      <p className="m-0 max-w-[640px] text-xl leading-[1.4] text-muted text-balance sm:text-2xl">{sub}</p>
      <Link
        href="/"
        className="mt-3 rounded-lg border border-line-strong bg-card px-[18px] py-[11px] text-sm font-semibold text-ink no-underline hover:bg-hover hover:text-ink hover:no-underline"
      >
        Start over
      </Link>
    </div>
  );
}
