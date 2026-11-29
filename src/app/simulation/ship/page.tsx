import { SimulationBanner } from "@/components/simulation-banner";
import { ShipScreen } from "@/components/ship-screen";

export const metadata = { title: "Simulation · Ship · Error Explainer" };

export default function SimulationShipPage() {
  return (
    <div className="flex flex-col gap-6">
      <SimulationBanner />
      <ShipScreen mode="simulation" />
    </div>
  );
}
