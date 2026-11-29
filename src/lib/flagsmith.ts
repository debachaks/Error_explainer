import "server-only";
import { Flagsmith } from "@flagsmith/nodejs";

// One SDK client per server instance. `enableEvents` is required for
// getExperimentFlag (which records the exposure) and trackEvent (conversions).
// Events are batched; every route that tracks something flushes after the
// response is sent (see `after()` in the route handlers), because a serverless
// instance can be frozen before the 10-second batch timer fires.

let client: Flagsmith | null = null;

// The server-side key is preferred; the client-side environment key also works
// for remote evaluation, which is all the app does.
function environmentKey(): string | undefined {
  return process.env.FLAGSMITH_SERVER_KEY || process.env.FLAGSMITH_ENVIRONMENT_KEY;
}

export function flagsmithConfigured(): boolean {
  return Boolean(environmentKey());
}

export function getFlagsmith(): Flagsmith {
  if (client) return client;
  const key = environmentKey();
  if (!key) {
    throw new Error("Set FLAGSMITH_SERVER_KEY (or FLAGSMITH_ENVIRONMENT_KEY)");
  }
  client = new Flagsmith({
    environmentKey: key,
    enableEvents: true,
    ...(process.env.FLAGSMITH_API_URL ? { apiUrl: withSlash(process.env.FLAGSMITH_API_URL) } : {}),
    // Self-hosted only: where the events service lives.
    ...(process.env.FLAGSMITH_EVENTS_URL
      ? { eventProcessorConfig: { eventsApiUrl: withSlash(process.env.FLAGSMITH_EVENTS_URL) } }
      : {}),
    requestTimeoutSeconds: 5,
  });
  return client;
}

function withSlash(url: string): string {
  return url.endsWith("/") ? url : `${url}/`;
}

// Plain on/off flag for the whole environment (no identity). Fails closed: if
// Flagsmith can't be reached, the feature stays off.
export async function isEnabled(feature: string): Promise<boolean> {
  if (!flagsmithConfigured()) return false;
  try {
    const flags = await getFlagsmith().getEnvironmentFlags();
    const flag = flags.getFlag(feature);
    if (process.env.NODE_ENV !== "production") {
      console.log(
        `[flagsmith] ${feature} evaluated: enabled=${flag.enabled} value=${JSON.stringify(flag.value)} source=${flag.isDefault ? "default (not found)" : "Flagsmith"}`,
      );
    }
    return !flag.isDefault && flag.enabled;
  } catch (err) {
    console.error(`[flagsmith] could not evaluate ${feature}`, err);
    return false;
  }
}
