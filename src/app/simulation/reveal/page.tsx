import { Suspense } from "react";
import { RevealBoard } from "@/components/reveal-board";
import { SimulationBanner } from "@/components/simulation-banner";
import { Notice } from "@/components/ui";
import { canSeeResults } from "@/lib/presenter";
import { headlineParts, loadReveal } from "@/lib/reveal-data";

export const metadata = { title: "Simulation · Reveal · Error Explainer" };

export default function SimulationRevealPage() {
  return (
    <div className="flex flex-col gap-6">
      <SimulationBanner />
      <Suspense fallback={<div className="h-[560px] animate-pulse rounded-[20px] bg-night" />}>
        <Reveal />
      </Suspense>
    </div>
  );
}

async function Reveal() {
  // Gated like the real reveal: it shows the persona picks, which raters must not see.
  if (!(await canSeeResults())) {
    return <Notice title="The simulation opens with the reveal">It shows the persona predictions, so it stays hidden while real developers are rating.</Notice>;
  }
  const data = await loadReveal({ refresh: true, mode: "simulation" });
  if (!data.configured) return <Notice title="Simulation environment not configured">Set SIM_FLAGSMITH_ENVIRONMENT_KEY.</Notice>;
  if (data.error) return <Notice title="Results unavailable">{data.error}</Notice>;
  return (
    <RevealBoard
      simulation
      rows={data.rows}
      headline={headlineParts(data.rows)}
      totalDevelopers={data.totalDevelopers}
      asOf={data.asOf}
    />
  );
}
