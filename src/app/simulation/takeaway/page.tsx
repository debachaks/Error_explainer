import { Suspense } from "react";
import { SimulationBanner } from "@/components/simulation-banner";
import { TakeawayView } from "@/components/takeaway-view";

export const metadata = { title: "Simulation · Takeaway · Error Explainer" };

export default function SimulationTakeawayPage() {
  return (
    <div className="flex flex-col gap-6">
      <SimulationBanner />
      <Suspense fallback={<div className="mx-auto h-80 max-w-[860px] animate-pulse rounded-[20px] bg-sunk" />}>
        <TakeawayView mode="simulation" />
      </Suspense>
    </div>
  );
}
