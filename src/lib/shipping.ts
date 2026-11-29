// What the "Ship the winner" agent proposes per user type, and how an
// approved proposal is applied in Flagsmith. Shared by the CLI agent and the
// web Ship screen. Only an official Flagsmith inference that clears the
// pre-registered 95% rule can produce a ship proposal.

import { VARIANTS, userTypeLabel, type UserTypeId } from "./config";
import type { TypeState } from "./experiments";
import type { FlagsmithAdmin } from "./flagsmith-admin";
import { pct } from "./verdict";

export type ShipAction = "ship_explain" | "ship_control" | "keep_testing" | "collecting" | "not_running" | "shipped";

export interface Suggestion {
  type: UserTypeId;
  label: string;
  action: ShipAction;
  title: string;
  reason: string;
  experimentId: number | null;
  optionId: number | null; // multivariate option id for explain_why
  approvable: boolean; // true only for ship_explain / ship_control
}

const solvedRate = (a: { n: number; conversions: number } | null) =>
  a && a.n > 0 ? pct(a.conversions / a.n) : "–";

export function suggest(state: TypeState): Suggestion {
  const label = userTypeLabel(state.type);
  const exp = state.experiment;
  const base = { type: state.type, label, experimentId: exp?.id ?? null, optionId: null, approvable: false };
  const groupWord = label.split(" ")[0].toLowerCase() + "s"; // juniors / seniors / students

  if (!exp || exp.status === "created") {
    return { ...base, action: "not_running", title: "Experiment not running yet", reason: "Start it with `pnpm agent start` once predictions are committed." };
  }
  if (exp.status === "completed") {
    const shipped =
      exp.rollout_decision === "variant" ? VARIANTS.explain.label : exp.rollout_decision === "control" ? VARIANTS.control.label : "the flag turned off";
    return { ...base, action: "shipped", title: `Shipped: ${shipped}`, reason: `Experiment completed${exp.ended_at ? ` on ${exp.ended_at.slice(0, 10)}` : ""}. Flagsmith now serves ${shipped} to every ${groupWord.slice(0, -1)}.` };
  }

  const v = state.solved;
  const c = solvedRate(v.control);
  const e = solvedRate(v.explain);
  if (v.kind === "winner" && v.official) {
    const explainWins = v.winner === "explain_why";
    const chance = explainWins ? v.official.chance_to_win : 1 - v.official.chance_to_win;
    const option =
      typeof exp.feature === "number"
        ? null
        : exp.feature.multivariate_options.find((o) => o.key === VARIANTS.explain.key) ?? null;
    const [winRate, loseRate] = explainWins ? [e, c] : [c, e];
    return {
      ...base,
      action: explainWins ? "ship_explain" : "ship_control",
      title: `Show ${groupWord} ${explainWins ? VARIANTS.explain.label : VARIANTS.control.label}`,
      reason: `Solved it ${winRate} of the time vs ${loseRate}, with a ${pct(chance)} chance of winning${chance < 0.96 ? ". Just clears the bar." : "."}`,
      optionId: option?.id ?? null,
      approvable: explainWins ? option !== null : true,
    };
  }
  if (v.kind === "too_close" && v.official) {
    const lead = Math.max(v.official.chance_to_win, 1 - v.official.chance_to_win);
    return {
      ...base,
      action: "keep_testing",
      title: `Keep testing with ${groupWord}`,
      reason: `${e} (Explain why) vs ${c} (Just the fix) is too close to call. A ${pct(lead)} chance isn't enough to pick a winner.`,
    };
  }
  const n = (v.control?.n ?? 0) + (v.explain?.n ?? 0);
  return {
    ...base,
    action: "collecting",
    title: `Still collecting ratings from ${groupWord}`,
    reason: `${n} ${n === 1 ? "developer" : "developers"} so far. Flagsmith gives a verdict once each version has 50 developers and 5 "This solved it" clicks.`,
  };
}

// Applies an approved suggestion: completes the experiment with the winning
// version, which makes Flagsmith serve it to the whole group from now on.
// Re-reads the experiment to confirm the change actually landed.
export async function applySuggestion(admin: FlagsmithAdmin, s: Suggestion): Promise<{ ok: boolean; detail: string }> {
  if (!s.approvable || s.experimentId === null) {
    return { ok: false, detail: "Nothing to apply for this group." };
  }
  const fresh = await admin.getExperiment(s.experimentId);
  if (fresh.status !== "running" && fresh.status !== "paused") {
    return { ok: false, detail: `Experiment is ${fresh.status}; nothing changed.` };
  }
  if (s.action === "ship_explain") {
    if (s.optionId === null) return { ok: false, detail: 'No "explain_why" variant found on the flag.' };
    await admin.completeExperiment(s.experimentId, { rollout_decision: "variant", rollout_variant: s.optionId });
  } else {
    await admin.completeExperiment(s.experimentId, { rollout_decision: "control" });
  }
  const after = await admin.getExperiment(s.experimentId);
  const expected = s.action === "ship_explain" ? "variant" : "control";
  if (after.status === "completed" && after.rollout_decision === expected) {
    return { ok: true, detail: `Live for all ${s.label.split(" ")[0].toLowerCase()}s` };
  }
  return { ok: false, detail: `Flagsmith reports status ${after.status}, decision ${after.rollout_decision}. Check the dashboard.` };
}
