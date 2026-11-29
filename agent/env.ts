// Loads .env.local / .env for CLI runs (Next.js does this itself for the app).
for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    // file absent: fine
  }
}

import { FlagsmithAdmin, adminConfigFromEnv } from "../src/lib/flagsmith-admin";

// `--sim` points every command at the Simulation environment instead of the live one.
export const SIM = process.argv.includes("--sim");

export function admin(): FlagsmithAdmin {
  const cfg = adminConfigFromEnv(process.env, SIM ? "simulation" : "live");
  if (SIM) console.log("\x1b[45m\x1b[1m SIMULATION \x1b[0m Flagsmith environment for simulated raters only (never real users)\n");
  if (!cfg) {
    console.error(
      `Missing Flagsmith admin config. Set ${SIM ? "SIM_FLAGSMITH_ENVIRONMENT_KEY" : "FLAGSMITH_ENVIRONMENT_KEY"} and FLAGSMITH_ADMIN_API_KEY (or FLAGSMITH_ADMIN_TOKEN) in .env.local.`,
    );
    process.exit(1);
  }
  return new FlagsmithAdmin(cfg);
}
