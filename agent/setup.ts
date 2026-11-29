// `pnpm agent setup "<hypothesis sentence>"`
//
// Turns one sentence into the whole Flagsmith setup, shows the plan, and
// creates it only after a person approves:
//   - a segment per user type (trait user_type = <id>)
//   - the two metrics (error_solved = main, understood_why = secondary)
//   - a multivariate flag per user type whose values are the two prompts
//   - an experiment per user type, targeted at that segment, 50/50, created
//     at 0% rollout so nobody is served a version before `start` (issue #9177)
// Idempotent: anything that already exists is reused, not duplicated.

import { generateText, Output } from "ai";
import { z } from "zod";
import { USER_TYPES, VARIANTS, flagNameFor, type UserTypeId, type VariantKey } from "../src/lib/config";
import { pickExperiment } from "../src/lib/experiments";
import type { FlagsmithAdmin, Feature, Metric, Segment } from "../src/lib/flagsmith-admin";
import { llmConfigured, getModel } from "../src/lib/llm";
import { EXPECTED, HYPOTHESIS, MAIN_METRIC, SECONDARY_METRIC } from "../src/lib/preregistration";
import { PROMPT_EXPLAIN_WHY, PROMPT_JUST_THE_FIX } from "../src/lib/prompts";
import { approve, bold, dim, green, log, yellow } from "./approve";

type Expectation = { winner: VariantKey; direction: "increase" | "decrease"; why: string };

const segmentName = (t: UserTypeId) => `user_type_${t}`;
const experimentName = (t: UserTypeId) => `Error Explainer: ${USER_TYPES.find((u) => u.id === t)!.label}`;

async function readHypothesis(sentence: string): Promise<Record<UserTypeId, Expectation>> {
  const fallback = Object.fromEntries(
    USER_TYPES.map((t) => [t.id, { ...EXPECTED[t.id], why: "from src/lib/preregistration.ts" }]),
  ) as Record<UserTypeId, Expectation>;
  if (!llmConfigured()) {
    console.log(dim("No model configured: using the pre-registered expectations."));
    return fallback;
  }
  const schema = z.object({
    groups: z.array(
      z.object({
        user_type: z.enum(["junior", "senior", "student"]),
        expected_better_version: z.enum(["just_the_fix", "explain_why"]),
        why: z.string().max(160),
      }),
    ),
  });
  const { output } = await generateText({
    model: getModel(),
    output: Output.object({ schema }),
    system:
      "You turn an A/B test hypothesis into a per-group expectation. There are exactly two versions of an AI error helper: just_the_fix (gives the corrected code straight away) and explain_why (explains the cause, then the fix). There are exactly three groups: junior (junior developers), senior (senior developers in a hurry), student (students learning to code). If the sentence does not mention a group, infer the closest group it does mention and say so in why.",
    prompt: `Hypothesis: "${sentence}"\nReturn one entry per group.`,
  });
  const out = { ...fallback };
  for (const g of output.groups) {
    const winner: VariantKey = g.expected_better_version === "explain_why" ? "explain_why" : "control";
    out[g.user_type] = { winner, direction: winner === "explain_why" ? "increase" : "decrease", why: g.why };
  }
  return out;
}

export async function setup(admin: FlagsmithAdmin, sentence: string | undefined): Promise<void> {
  const hypothesis = sentence?.trim() || HYPOTHESIS;
  const env = await admin.getEnvironment();
  const projectId = env.project;
  console.log(bold(`Flagsmith environment "${env.name}" (project ${projectId})`));
  console.log(`Hypothesis: "${hypothesis}"`);

  const expectations = await readHypothesis(hypothesis);
  for (const t of USER_TYPES) {
    const e = expectations[t.id];
    const pre = EXPECTED[t.id];
    const label = e.winner === "explain_why" ? VARIANTS.explain.label : VARIANTS.control.label;
    const note = e.winner === pre.winner ? "" : yellow("  (differs from the pre-registered plan)");
    console.log(`  ${t.label}: expects "${label}" to win. ${dim(e.why)}${note}`);
  }

  // ---- discover what already exists --------------------------------------
  const [metrics, experiments] = await Promise.all([admin.listMetrics(), admin.listExperiments()]);
  const existing = {
    segments: {} as Partial<Record<UserTypeId, Segment | null>>,
    features: {} as Partial<Record<UserTypeId, Feature | null>>,
    solved: metrics.find((m) => m.definition?.event === MAIN_METRIC.event) ?? null,
    understood: metrics.find((m) => m.definition?.event === SECONDARY_METRIC.event) ?? null,
  };
  for (const t of USER_TYPES) {
    existing.segments[t.id] = await admin.findSegment(projectId, segmentName(t.id));
    existing.features[t.id] = await admin.findFeature(projectId, flagNameFor(t.id));
  }

  const plan: string[] = [];
  const mark = (exists: boolean, what: string) => plan.push(`${exists ? dim("exists ") : green("create ")} ${what}`);
  for (const t of USER_TYPES) mark(Boolean(existing.segments[t.id]), `segment ${segmentName(t.id)}  (trait user_type = "${t.id}")`);
  mark(Boolean(existing.solved), `metric "${MAIN_METRIC.name}"  event ${MAIN_METRIC.event}, occurrence, higher is better  [main]`);
  mark(Boolean(existing.understood), `metric "${SECONDARY_METRIC.name}"  event ${SECONDARY_METRIC.event}, occurrence, higher is better`);
  for (const t of USER_TYPES) {
    const f = existing.features[t.id];
    mark(Boolean(f), `flag ${flagNameFor(t.id)}  control = "Just the fix" prompt, variant "explain_why" = "Explain why" prompt`);
    const exp = pickExperiment(experiments, flagNameFor(t.id));
    const live = exp && exp.status !== "completed";
    mark(
      Boolean(live),
      `experiment "${experimentName(t.id)}"  audience ${segmentName(t.id)}, 50/50, rollout 0% until start, expects ${expectations[t.id].direction}`,
    );
  }

  if (!(await approve("setup", "Create the Error Explainer experiments in Flagsmith", plan))) return;

  // ---- apply ---------------------------------------------------------------
  const segs: Partial<Record<UserTypeId, Segment>> = {};
  for (const t of USER_TYPES) {
    segs[t.id] = existing.segments[t.id] ?? (await admin.createTraitSegment(projectId, segmentName(t.id), "user_type", t.id));
  }
  const solved: Metric =
    existing.solved ??
    (await admin.createMetric({ ...MAIN_METRIC, aggregation: "occurrence", direction: "up" }));
  const understood: Metric =
    existing.understood ??
    (await admin.createMetric({ ...SECONDARY_METRIC, aggregation: "occurrence", direction: "up" }));

  for (const t of USER_TYPES) {
    const flag = flagNameFor(t.id);
    let feature =
      existing.features[t.id] ??
      (await admin.createFeature(projectId, {
        name: flag,
        description: `Error Explainer help style for "${t.label}". Value = the prompt the AI follows.`,
        initial_value: PROMPT_JUST_THE_FIX,
        default_enabled: true,
      }));
    feature = await admin.getFeature(projectId, feature.id);
    let option = feature.multivariate_options.find((o) => o.key === VARIANTS.explain.key);
    if (!option) {
      option = await admin.createMvOption(projectId, feature.id, {
        key: VARIANTS.explain.key,
        string_value: PROMPT_EXPLAIN_WHY,
      });
    }
    // Issue #9154: check the key really stuck, or exposures are never counted.
    const check = await admin.getFeature(projectId, feature.id);
    if (!check.multivariate_options.some((o) => o.id === option!.id && o.key === VARIANTS.explain.key)) {
      throw new Error(`Variant key for ${flag} did not persist. Set it to "explain_why" in the dashboard and re-run.`);
    }

    const current = pickExperiment(await admin.listExperiments(), flag);
    if (current && current.status !== "completed") {
      console.log(dim(`  ${flag}: experiment ${current.id} already ${current.status}`));
      continue;
    }
    const created = await admin.createExperiment({
      feature: feature.id,
      name: experimentName(t.id),
      hypothesis: `${hypothesis} For this group we expect "Explain why" to ${expectations[t.id].direction} the "This solved it" rate versus "Just the fix".`,
      metrics: [
        { metric: solved.id, expected_direction: expectations[t.id].direction },
        { metric: understood.id, expected_direction: "increase" },
      ],
      experiment_rollout: {
        enabled: true,
        rollout_percentage: 0, // issue #9177: a draft above 0% already serves variants
        feature_state_value: { type: "string", value: PROMPT_JUST_THE_FIX },
        multivariate_feature_state_values: [{ multivariate_feature_option: option.id, percentage_allocation: 50 }],
        audience: { match: "any", segment_ids: [segs[t.id]!.id] },
      },
    });
    console.log(green(`  ${flag}: created experiment ${created.id} (status ${created.status}, rollout 0%)`));
    log({ action: "setup.created_experiment", type: t.id, experiment: created.id });
  }
  console.log(`\nNext: commit predictions (pnpm predict), then ${bold("pnpm agent start")}.`);
}
