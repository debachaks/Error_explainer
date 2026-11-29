// The pre-registered plan. Committed to git before any ratings are collected,
// so the commit time proves the plan (and the persona predictions in
// predictions.json) came first. Do not edit after sharing the app.

import type { UserTypeId, VariantKey } from "./config";

export const HYPOTHESIS = "Juniors are helped more by explanations; seniors by the fix.";

// What the hypothesis expects per group. Students are expected to behave like
// juniors (they are learning too). "increase" = "Explain why" should raise the
// "This solved it" rate versus "Just the fix".
export const EXPECTED: Record<UserTypeId, { winner: VariantKey; direction: "increase" | "decrease" }> = {
  junior: { winner: "explain_why", direction: "increase" },
  senior: { winner: "control", direction: "decrease" },
  student: { winner: "explain_why", direction: "increase" },
};

export const MAIN_METRIC = {
  name: "Error solved",
  event: "error_solved",
  description: 'Rater clicked "This solved it" at least once (main metric).',
} as const;

export const SECONDARY_METRIC = {
  name: "Understood why",
  event: "understood_why",
  description: 'Rater clicked "I understand why now" at least once (reported separately, never used to pick a winner).',
} as const;

export const DECISION_RULE =
  'A version wins a user type only when Flagsmith\'s chance to win on "Error solved" is at least 95% (or at most 5%, meaning the other version wins). Anything in between is "too close to call". Below Flagsmith\'s floor of 50 identities and 5 conversions per version there is no verdict.';
