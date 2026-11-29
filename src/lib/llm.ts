// Model access goes through the AI SDK. A plain "provider/model" string is
// routed via the AI Gateway (AI_GATEWAY_API_KEY locally, OIDC on Vercel), so
// the model can be swapped with one env var and no code change.

export const DEFAULT_MODEL = "openai/gpt-5-mini";

export function modelId(): string {
  return process.env.AI_MODEL?.trim() || DEFAULT_MODEL;
}

// On a Vercel deployment the gateway authenticates with the OIDC token the
// platform attaches to each request, which is not an env var at runtime.
export function llmConfigured(): boolean {
  return Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN || process.env.VERCEL === "1");
}
