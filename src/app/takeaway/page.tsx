import { Suspense } from "react";
import { TakeawayView } from "@/components/takeaway-view";

export const metadata = { title: "Takeaway · Error Explainer" };

export default function TakeawayPage() {
  return (
    <Suspense fallback={<div className="mx-auto h-80 max-w-[860px] animate-pulse rounded-[20px] bg-sunk" />}>
      <TakeawayView mode="live" />
    </Suspense>
  );
}
