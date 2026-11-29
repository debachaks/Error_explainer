// Generates the AI persona predictions BEFORE any real ratings exist.
//
//   pnpm predict            # writes predictions.json + PREDICTIONS.md
//   pnpm predict --force    # overwrite (only before the app is shared!)
//
// Each persona sees the two prompt versions and the two real answers they
// produce for the same sample error, then predicts which version its group
// will mark "This solved it" more often. Commit the output straight away: the
// commit time is the proof that predictions came before data.

for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    // file absent: fine
  }
}

import { createHash } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import { generateText, Output } from "ai";
import { z } from "zod";
import { USER_TYPES, VARIANTS, type UserTypeId } from "../src/lib/config";
import { getModel, modelId } from "../src/lib/llm";
import { DECISION_RULE, HYPOTHESIS, MAIN_METRIC } from "../src/lib/preregistration";
import { PROMPT_EXPLAIN_WHY, PROMPT_JUST_THE_FIX, systemPrompt } from "../src/lib/prompts";

const OUT_JSON = "predictions.json";
const OUT_MD = "PREDICTIONS.md";

const SAMPLE_ERROR = `TypeError: Cannot read properties of undefined (reading 'map')
    at UserList (src/components/UserList.jsx:12:22)
    at renderWithHooks (react-dom.development.js:16305:18)`;

const PERSONA_BRIEF: Record<UserTypeId, string> = {
  junior:
    "a junior developer, one to two years into your first job. You ship real features but often meet errors you have not seen before.",
  senior:
    "a senior developer with ten years of experience, in the middle of a busy day. You already know most of the concepts and just want to get unblocked.",
  student:
    "a computer science student learning to code. You are still building a mental model of how programs fail.",
};

const Prediction = z.object({
  pick: z.enum(["just_the_fix", "explain_why"]),
  confidence: z.number().min(0.5).max(1).describe("How sure you are, from 0.5 (coin flip) to 1"),
  reason: z.string().max(200).describe("One line, in your own voice"),
});

async function main() {
  if (existsSync(OUT_JSON) && !process.argv.includes("--force")) {
    console.error(`${OUT_JSON} already exists. Predictions are locked once committed.`);
    console.error("Use --force only if the app has not been shared with anyone yet.");
    process.exit(1);
  }
  const model = getModel();
  console.log(`Model: ${modelId()}`);

  // Real answers from both versions, so personas judge outputs, not just intentions.
  const [fixAnswer, explainAnswer] = await Promise.all(
    [PROMPT_JUST_THE_FIX, PROMPT_EXPLAIN_WHY].map(async (p) => {
      const { text } = await generateText({
        model,
        system: systemPrompt(p, "Developer"),
        prompt: `Here is the error:\n\n${SAMPLE_ERROR}`,
        maxOutputTokens: 1200,
      });
      return text;
    }),
  );

  const predictions = Object.fromEntries(
    await Promise.all(
      USER_TYPES.map(async (t) => {
        const { output } = await generateText({
          model,
          output: Output.object({ schema: Prediction }),
          system: `You are ${PERSONA_BRIEF[t.id]} You are predicting how people LIKE YOU (the group "${t.label}") will react, not judging which answer is objectively better.`,
          prompt: `A tool helps developers with error messages. It has two versions.

VERSION "just_the_fix" (instructions it follows):
${PROMPT_JUST_THE_FIX}

VERSION "explain_why" (instructions it follows):
${PROMPT_EXPLAIN_WHY}

For this error:
${SAMPLE_ERROR}

"just_the_fix" answered:
---
${fixAnswer}
---

"explain_why" answered:
---
${explainAnswer}
---

After each answer, people in your group click "This solved it" if the answer got them unstuck.
Which version will your group click "This solved it" on more often? Give your pick, your confidence and a one-line reason.`,
        });
        const pick = output.pick === "explain_why" ? VARIANTS.explain.key : VARIANTS.control.key;
        return [t.id, { pick, confidence: output.confidence, reason: output.reason }];
      }),
    ),
  );

  const sha = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 16);
  const record = {
    generated_at: new Date().toISOString(),
    model: modelId(),
    hypothesis: HYPOTHESIS,
    main_metric: MAIN_METRIC.event,
    decision_rule: DECISION_RULE,
    prompt_sha256: { control: sha(PROMPT_JUST_THE_FIX), explain_why: sha(PROMPT_EXPLAIN_WHY) },
    sample_error: SAMPLE_ERROR,
    predictions,
  };
  writeFileSync(OUT_JSON, JSON.stringify(record, null, 2) + "\n");

  const label = (k: string) => (k === VARIANTS.explain.key ? VARIANTS.explain.label : VARIANTS.control.label);
  const md = `# Pre-registered predictions

Generated ${record.generated_at} with \`${record.model}\`, before any real ratings. The git commit that adds this file is the timestamp that matters.

**Hypothesis:** ${HYPOTHESIS}

**Main metric:** "This solved it" (\`${MAIN_METRIC.event}\`), occurrence per rater.

**Decision rule:** ${DECISION_RULE}

| User type | Persona predicts | Confidence | Reason |
|---|---|---|---|
${USER_TYPES.map((t) => {
  const p = predictions[t.id] as { pick: string; confidence: number; reason: string };
  return `| ${t.label} | ${label(p.pick)} | ${Math.round(p.confidence * 100)}% | ${p.reason.replace(/\|/g, "\\|")} |`;
}).join("\n")}

Prompt fingerprints (sha256, first 16 hex): Just the fix \`${record.prompt_sha256.control}\`, Explain why \`${record.prompt_sha256.explain_why}\`.
`;
  writeFileSync(OUT_MD, md);
  console.log(md);
  console.log(`Wrote ${OUT_JSON} and ${OUT_MD}. Commit both now, before sharing the app.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
