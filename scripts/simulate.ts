// SIMULATION ONLY. Sends simulated raters to the separate "Simulation"
// Flagsmith environment (SIM_FLAGSMITH_SERVER_KEY), never the live one.
//
//   pnpm simulate              # 140 simulated raters per user type
//   pnpm simulate --per-type 200
//
// Why it exists: no real group can reach Flagsmith's floor of 50 developers
// per version before the hackathon deadline, so this exercises the rest of the
// pipeline end to end (Flagsmith's verdict, the 95% rule, the agent's
// proposal, a person's approval, Flagsmith shipping the winner).
//
// What it says about real developers: NOTHING. Each simulated rater clicks
// "This solved it" with a fixed probability that WE chose, listed below. The
// outcome is set by these inputs, not learned from anyone. Every identity is
// named sim_<type>_<n> and carries the trait simulated=true.

for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    // file absent: fine
  }
}

import { Flagsmith } from "@flagsmith/nodejs";
import { EVENTS, USER_TYPES, flagNameFor, type UserTypeId } from "../src/lib/config";

// Chosen inputs: probability that a simulated rater clicks each button.
// Shaped so one group gets a clear "Just the fix" win, one a clear "Explain
// why" win, and one stays too close to call, to show every outcome.
export const SIMULATED_RATES: Record<UserTypeId, { control: [number, number]; explain_why: [number, number] }> = {
  //            [solved, understood]
  senior: { control: [0.74, 0.25], explain_why: [0.52, 0.7] },
  junior: { control: [0.48, 0.22], explain_why: [0.72, 0.74] },
  student: { control: [0.6, 0.3], explain_why: [0.64, 0.72] },
};

// Small seeded PRNG (mulberry32) so a rerun produces the same raters.
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function main() {
  const key = process.env.SIM_FLAGSMITH_SERVER_KEY;
  if (!key) throw new Error("SIM_FLAGSMITH_SERVER_KEY is not set (Simulation environment).");
  if (key === process.env.FLAGSMITH_SERVER_KEY) throw new Error("Refusing: the simulation key equals the live key.");
  const arg = process.argv.indexOf("--per-type");
  const perType = arg > 0 ? Number(process.argv[arg + 1]) : 140;
  const runTag = Date.now().toString(36);

  const fs = new Flagsmith({ environmentKey: key, enableEvents: true });
  const random = rng(20261129);
  const tally: Record<string, { n: number; solved: number; understood: number }> = {};

  for (const t of USER_TYPES) {
    const flag = flagNameFor(t.id);
    const jobs = Array.from({ length: perType }, (_, i) => i);
    // Small batches keep the request rate polite.
    for (let start = 0; start < jobs.length; start += 10) {
      await Promise.all(
        jobs.slice(start, start + 10).map(async (i) => {
          const identity = `sim_${t.id}_${runTag}_${i}`;
          const f = await fs.getExperimentFlag(flag, identity, { user_type: t.id, simulated: true });
          const variant = "variant" in f && f.variant === "explain_why" ? "explain_why" : "control";
          const enrolled = "experiment" in f ? (f.experiment?.inExperiment ?? false) : false;
          if (!enrolled) return;
          const [pSolved, pUnderstood] = SIMULATED_RATES[t.id][variant];
          const k = `${t.id}/${variant}`;
          tally[k] ??= { n: 0, solved: 0, understood: 0 };
          tally[k].n++;
          if (random() < pSolved) {
            fs.trackEvent(EVENTS.solved, { identifier: identity });
            tally[k].solved++;
          }
          if (random() < pUnderstood) {
            fs.trackEvent(EVENTS.understood, { identifier: identity });
            tally[k].understood++;
          }
        }),
      );
    }
    console.log(`${t.label}: ${perType} simulated raters sent`);
  }
  await fs.close(); // flush every buffered event before exiting
  console.log("\nSent to the Simulation environment (what the simulator rolled, before Flagsmith counts it):");
  for (const [k, v] of Object.entries(tally).sort()) {
    console.log(`  ${k.padEnd(22)} ${v.n} raters · solved ${v.solved} · understood ${v.understood}`);
  }
  console.log("\nFlagsmith ingests events asynchronously; run `pnpm agent status --sim` in a few minutes.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
