import { Suspense } from "react";
import { RevealBoard } from "@/components/reveal-board";
import { Notice } from "@/components/ui";
import { canSeeResults } from "@/lib/presenter";
import { headlineParts, loadReveal } from "@/lib/reveal-data";

export const metadata = { title: "Reveal · Error Explainer" };

export default function RevealPage() {
  return (
    <Suspense fallback={<div className="h-[560px] animate-pulse rounded-[20px] bg-night" />}>
      <Reveal />
    </Suspense>
  );
}

async function Reveal() {
  if (!(await canSeeResults())) {
    return (
      <Notice title="The reveal opens when ratings close">
        Results stay hidden while developers are still rating, so nobody is nudged toward an answer.
      </Notice>
    );
  }
  // Opportunistic refresh: Flagsmith recomputes at most once per 5 minutes.
  const data = await loadReveal({ refresh: true });
  if (!data.configured) {
    return <Notice title="Flagsmith is not connected">Set the Flagsmith admin keys to see live results.</Notice>;
  }
  if (data.error) return <Notice title="Results unavailable">{data.error}</Notice>;
  return (
    <RevealBoard
      rows={data.rows}
      headline={headlineParts(data.rows)}
      totalDevelopers={data.totalDevelopers}
      asOf={data.asOf}
    />
  );
}
