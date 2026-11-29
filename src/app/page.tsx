import { connection } from "next/server";
import { Suspense } from "react";
import { ExplainFlow } from "@/components/explain-flow";
import { isEnabled } from "@/lib/flagsmith";

export default function Home() {
  return (
    <Suspense fallback={<ExplainFlow showDemoButton={false} />}>
      <HomeWithFlags />
    </Suspense>
  );
}

// `show_demo_button` (Flagsmith) controls the "No error handy? Try:" sample
// errors on the Start screen. Evaluated per request on the server.
async function HomeWithFlags() {
  await connection();
  const showDemoButton = await isEnabled("show_demo_button");
  return <ExplainFlow showDemoButton={showDemoButton} />;
}
