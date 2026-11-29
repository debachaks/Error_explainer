import "server-only";
import { Flagsmith } from "@flagsmith/nodejs";

// One SDK client per server instance. `enableEvents` is required for
// getExperimentFlag (which records the exposure) and trackEvent (conversions).
// Events are batched; every route that tracks something flushes after the
// response is sent (see `after()` in the route handlers), because a serverless
// instance can be frozen before the 10-second batch timer fires.

let client: Flagsmith | null = null;

export function flagsmithConfigured(): boolean {
  return Boolean(process.env.FLAGSMITH_SERVER_KEY);
}

export function getFlagsmith(): Flagsmith {
  if (client) return client;
  const environmentKey = process.env.FLAGSMITH_SERVER_KEY;
  if (!environmentKey) {
    throw new Error("FLAGSMITH_SERVER_KEY is not set");
  }
  client = new Flagsmith({
    environmentKey,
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
