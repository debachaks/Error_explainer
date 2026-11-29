// Ship-the-winner agent for Error Explainer.
//
//   pnpm agent setup ["hypothesis sentence"]   create segments, metrics, flags, experiments (approval)
//   pnpm agent start                           start experiments and open rollout to 100% (approval)
//   pnpm agent status                          one-screen status of every group
//   pnpm agent brief                           daily plain-English briefing -> briefings/<date>.md
//   pnpm agent ship                            ship each group's winner (approval per group)
//
// Add --sim to any command to run it against the Simulation environment.

import { admin } from "./env";
import { loadTypeStates } from "../src/lib/experiments";
import { suggest } from "../src/lib/shipping";
import { pct, rate } from "../src/lib/verdict";
import { bold, dim } from "./approve";
import { brief } from "./brief";
import { setup } from "./setup";
import { ship } from "./ship";
import { start } from "./start";

async function status(): Promise<void> {
  const { states, metrics } = await loadTypeStates(admin(), { refresh: true });
  if (!metrics.solved) console.log(dim("Main metric not found. Run `pnpm agent setup`."));
  for (const s of states) {
    const v = s.solved;
    const chance = v.official
      ? `${pct(v.official.chance_to_win, 1)} official`
      : v.preliminary
        ? `${pct(v.preliminary.chance_to_win, 1)} preliminary`
        : "–";
    console.log(bold(suggest(s).label));
    console.log(
      `  experiment ${s.experiment?.id ?? "–"} (${s.experiment?.status ?? "none"}) · Just the fix ${rate(v.control)} · Explain why ${rate(v.explain)} · chance Explain why wins: ${chance}`,
    );
    console.log(dim(`  ${suggest(s).title}`));
  }
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2).filter((a) => a !== "--sim");
  switch (cmd) {
    case "setup":
      return setup(admin(), rest.join(" "));
    case "start":
      return start(admin());
    case "status":
      return status();
    case "brief":
      return brief(admin());
    case "ship":
      return ship(admin());
    default:
      console.log(`Usage: pnpm agent <setup ["hypothesis"] | start | status | brief | ship>`);
      process.exit(cmd ? 1 : 0);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
