import { after } from "next/server";
import { generateText } from "ai";
import { z } from "zod";
import { MAX_ERROR_CHARS, flagNameFor, isUserType, userTypeLabel } from "@/lib/config";
import { flagsmithConfigured, getFlagsmith } from "@/lib/flagsmith";
import { getOrCreateIdentity } from "@/lib/identity";
import { llmConfigured, modelId } from "@/lib/llm";
import { PROMPT_JUST_THE_FIX, systemPrompt } from "@/lib/prompts";
import { allow } from "@/lib/rate-limit";
import { findSecret } from "@/lib/secrets";

export const maxDuration = 60;

const Body = z.object({
  userType: z.string().refine(isUserType),
  error: z.string().trim().min(8).max(MAX_ERROR_CHARS),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: `Paste an error message (8 to ${MAX_ERROR_CHARS} characters) and pick who you are.` },
      { status: 400 },
    );
  }
  const userType = parsed.data.userType as Parameters<typeof flagNameFor>[0];
  const errorText = parsed.data.error;

  const secret = findSecret(errorText);
  if (secret) {
    return Response.json(
      { error: `That looks like it contains a ${secret}. Remove it and try again (and rotate it if it was real).` },
      { status: 422 },
    );
  }
  if (!llmConfigured()) {
    return Response.json({ error: "The AI model is not configured on this server." }, { status: 503 });
  }

  const identity = await getOrCreateIdentity(userType);
  if (!allow(identity, 20, 60 * 60 * 1000)) {
    return Response.json({ error: "That's a lot of errors for one hour. Try again a bit later." }, { status: 429 });
  }

  // Flagsmith decides the version: the flag's value IS the prompt text.
  // getExperimentFlag also records the exposure for enrolled identities.
  let versionPrompt = PROMPT_JUST_THE_FIX;
  let enrolled = false;
  if (flagsmithConfigured()) {
    try {
      const fs = getFlagsmith();
      const flag = await fs.getExperimentFlag(flagNameFor(userType), identity, { user_type: userType });
      if (!flag.isDefault && typeof flag.value === "string" && flag.value.trim()) {
        versionPrompt = flag.value;
      }
      enrolled = "experiment" in flag ? (flag.experiment?.inExperiment ?? false) : false;
      after(() => fs.flushEvents());
    } catch (err) {
      console.error("[explain] flag evaluation failed, serving the control prompt", err);
    }
  }

  try {
    const { text } = await generateText({
      model: modelId(),
      system: systemPrompt(versionPrompt, userTypeLabel(userType)),
      prompt: `Here is the error:\n\n${errorText}`,
      maxOutputTokens: 1500,
    });
    // The version is deliberately not sent to the browser: raters should not
    // know which version they are rating.
    return Response.json({ answer: text, enrolled });
  } catch (err) {
    console.error("[explain] model call failed", err);
    return Response.json({ error: "The AI model did not answer. Try again in a moment." }, { status: 502 });
  }
}
