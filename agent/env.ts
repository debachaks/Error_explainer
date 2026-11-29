// Loads .env.local / .env for CLI runs (Next.js does this itself for the app).
for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    // file absent: fine
  }
}

import { FlagsmithAdmin, adminConfigFromEnv } from "../src/lib/flagsmith-admin";

export function admin(): FlagsmithAdmin {
  const cfg = adminConfigFromEnv();
  if (!cfg) {
    console.error(
      "Missing Flagsmith admin config. Set FLAGSMITH_ENVIRONMENT_KEY and FLAGSMITH_ADMIN_API_KEY (or FLAGSMITH_ADMIN_TOKEN) in .env.local.",
    );
    process.exit(1);
  }
  return new FlagsmithAdmin(cfg);
}
