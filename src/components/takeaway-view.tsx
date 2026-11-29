import Link from "next/link";
import { Notice } from "@/components/ui";
import type { Mode } from "@/lib/flagsmith-admin";
import { canSeeResults } from "@/lib/presenter";
import { loadReveal } from "@/lib/reveal-data";

const SHORT: Record<string, string> = { senior: "Senior", junior: "Junior", student: "Student" };

export async function TakeawayView({ mode }: { mode: Mode }) {
  if (!(await canSeeResults())) return <Notice title="The takeaway comes after the reveal" />;
  const data = await loadReveal({ mode });
  if (!data.configured || data.error) return <Notice title="Results unavailable">{data.error ?? "Flagsmith is not connected."}</Notice>;

  const sim = mode === "simulation";
  const judged = data.rows.filter((r) => r.mark !== "none");
  const right = judged.filter((r) => r.mark === "right").length;
  const headline =
    judged.length === 0
      ? "No verdicts yet."
      : sim
        ? `Against simulated raters, the personas got ${right} of ${judged.length} right.`
        : `AI personas got ${right} of ${judged.length} right.`;
  const sub = sim
    ? "That only shows the pipeline works: we chose the simulated solve rates. The real answer is on the real reveal."
    : judged.length === 0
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
      <h1 className="m-0 max-w-[900px] font-display text-[36px] leading-[1.05] font-extrabold tracking-[-0.03em] text-balance sm:text-[56px]">
        {headline}
      </h1>
      <p className="m-0 max-w-[680px] text-xl leading-[1.4] text-muted text-balance sm:text-2xl">{sub}</p>
      <Link
        href={sim ? "/reveal" : "/"}
        className="mt-3 rounded-lg border border-line-strong bg-card px-[18px] py-[11px] text-sm font-semibold text-ink no-underline hover:bg-hover hover:text-ink hover:no-underline"
      >
        {sim ? "See the real experiment" : "Start over"}
      </Link>
    </div>
  );
}
