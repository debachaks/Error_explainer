// Model access goes through the AI SDK, so the provider is one env change:
//   - LLM_BASE_URL + LLM_API_KEY set: any OpenAI-compatible endpoint, model LLM_MODEL.
//   - otherwise: the AI Gateway with a "provider/model" string
//     (AI_GATEWAY_API_KEY locally, OIDC on Vercel), model AI_MODEL.
// Both versions of the experiment always use the same model, so the only
// difference between them is the prompt Flagsmith serves.

import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type { LanguageModel } from "ai";

export const DEFAULT_GATEWAY_MODEL = "openai/gpt-5-mini";
export const DEFAULT_COMPATIBLE_MODEL = "gpt-oss-120b";

function compatibleEndpoint(): { baseURL: string; apiKey: string } | null {
  const baseURL = process.env.LLM_BASE_URL?.trim();
  const apiKey = process.env.LLM_API_KEY?.trim();
  return baseURL && apiKey ? { baseURL, apiKey } : null;
}

export function modelId(): string {
  if (compatibleEndpoint()) return process.env.LLM_MODEL?.trim() || DEFAULT_COMPATIBLE_MODEL;
  return process.env.AI_MODEL?.trim() || DEFAULT_GATEWAY_MODEL;
}

export function getModel(): LanguageModel {
  const endpoint = compatibleEndpoint();
  if (endpoint) {
    return createOpenAICompatible({ name: "compatible", ...endpoint, supportsStructuredOutputs: true })(modelId());
  }
  return modelId();
}

// On a Vercel deployment the gateway authenticates with the OIDC token the
// platform attaches to each request, which is not an env var at runtime.
export function llmConfigured(): boolean {
  return Boolean(
    compatibleEndpoint() ||
      process.env.AI_GATEWAY_API_KEY ||
      process.env.VERCEL_OIDC_TOKEN ||
      process.env.VERCEL === "1",
  );
}
