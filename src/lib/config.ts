// Shared, client-safe configuration. Nothing here reads secrets.

export const USER_TYPES = [
  {
    id: "junior",
    label: "Junior developer",
    blurb: "A year or two in, shipping real code, still meeting new errors.",
  },
  {
    id: "senior",
    label: "Senior developer in a hurry",
    blurb: "Knows the stack, wants to get unblocked and move on.",
  },
  {
    id: "student",
    label: "Student learning to code",
    blurb: "Learning the basics; the error is part of the lesson.",
  },
] as const;

export type UserTypeId = (typeof USER_TYPES)[number]["id"];

export function isUserType(value: unknown): value is UserTypeId {
  return USER_TYPES.some((t) => t.id === value);
}

export function userTypeLabel(id: UserTypeId): string {
  return USER_TYPES.find((t) => t.id === id)!.label;
}

// One multivariate flag (and so one experiment) per user type. Flagsmith allows
// a flag in only one running experiment at a time, and each experiment is
// targeted at the segment `user_type = <id>`, so Flagsmith computes the chance
// to win separately for every group.
export function flagNameFor(type: UserTypeId): string {
  return `help_style_${type}`;
}

// The two versions. `control` is Flagsmith's reserved key for the flag's own
// value; the other version is a keyed multivariate option.
export const VARIANTS = {
  control: { key: "control", label: "Just the fix" },
  explain: { key: "explain_why", label: "Explain why" },
} as const;

export type VariantKey = "control" | "explain_why";

export function variantLabel(key: string | undefined | null): string {
  if (key === VARIANTS.explain.key) return VARIANTS.explain.label;
  if (key === VARIANTS.control.key) return VARIANTS.control.label;
  return "Unknown version";
}

// Event names sent with trackEvent. They must match the metric definitions in
// Flagsmith exactly (case-sensitive).
export const EVENTS = {
  solved: "error_solved", // main metric
  understood: "understood_why", // reported separately
} as const;

// Pre-registered decision rule: a version wins a user type only when
// Flagsmith's chance to win is at least 95% (or at most 5%, which means the
// other version wins). Anything in between is "too close to call".
export const WIN_THRESHOLD = 0.95;

// Flagsmith withholds inference below these per-version floors
// (api/experimentation/constants.py in the Flagsmith repo).
export const FLAGSMITH_MIN_IDENTITIES_PER_VARIANT = 50;
export const FLAGSMITH_MIN_CONVERSIONS_PER_VARIANT = 5;

export const MAX_ERROR_CHARS = 6000;

export const REPO_URL = "https://github.com/debachaks/Error_explainer";
export const PREDICTIONS_HISTORY_URL = `${REPO_URL}/commits/main/predictions.json`;

export function formatStamp(iso: string): string {
  const d = new Date(iso);
  return `${d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}, ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC`;
}
