// Turns a Flagsmith results payload into a verdict under our pre-registered
// rule. Client-safe (no secrets, no I/O).

import {
  FLAGSMITH_MIN_CONVERSIONS_PER_VARIANT,
  FLAGSMITH_MIN_IDENTITIES_PER_VARIANT,
  VARIANTS,
  WIN_THRESHOLD,
  type VariantKey,
} from "./config";

export interface ArmStats {
  n: number; // identities exposed
  conversions: number; // identities that converted at least once
}

export interface InferenceLike {
  lift: number;
  ci_low: number;
  ci_high: number;
  chance_to_win: number; // chance that "Explain why" beats "Just the fix"
}

export type VerdictKind =
  | "winner" // official Flagsmith inference cleared the 95% rule
  | "too_close" // official inference exists but sits between 5% and 95%
  | "collecting" // below Flagsmith's per-version floor, no official inference
  | "no_data"; // experiment not started or no results yet

export interface Verdict {
  kind: VerdictKind;
  winner: VariantKey | null;
  official: InferenceLike | null;
  // Same formula as Flagsmith, computed from Flagsmith's own counts, shown
  // only while Flagsmith withholds inference. Never used to declare a winner.
  preliminary: InferenceLike | null;
  control: ArmStats | null;
  explain: ArmStats | null;
}

interface RawVariantStats {
  n: number;
  sum: number;
  sum_squares: number;
}

export function verdictFromMetric(
  metric:
    | {
        variants: Record<string, RawVariantStats>;
        inference: Record<string, InferenceLike | null>;
      }
    | null
    | undefined,
): Verdict {
  if (!metric) {
    return { kind: "no_data", winner: null, official: null, preliminary: null, control: null, explain: null };
  }
  const c = metric.variants[VARIANTS.control.key];
  const t = metric.variants[VARIANTS.explain.key];
  const control = c ? { n: c.n, conversions: c.sum } : null;
  const explain = t ? { n: t.n, conversions: t.sum } : null;
  const official = metric.inference[VARIANTS.explain.key] ?? null;

  if (official) {
    if (official.chance_to_win >= WIN_THRESHOLD) {
      return { kind: "winner", winner: "explain_why", official, preliminary: null, control, explain };
    }
    if (official.chance_to_win <= 1 - WIN_THRESHOLD) {
      return { kind: "winner", winner: "control", official, preliminary: null, control, explain };
    }
    return { kind: "too_close", winner: null, official, preliminary: null, control, explain };
  }

  if (!c && !t) {
    return { kind: "no_data", winner: null, official: null, preliminary: null, control, explain };
  }
  return {
    kind: "collecting",
    winner: null,
    official: null,
    preliminary: c && t ? compareToControl(c, t) : null,
    control,
    explain,
  };
}

// Progress toward Flagsmith's floor for showing a result, 0..1.
export function progressToFloor(v: Verdict): number {
  const arms = [v.control, v.explain];
  const parts = arms.flatMap((a) => [
    Math.min(1, (a?.n ?? 0) / FLAGSMITH_MIN_IDENTITIES_PER_VARIANT),
    Math.min(1, (a?.conversions ?? 0) / FLAGSMITH_MIN_CONVERSIONS_PER_VARIANT),
  ]);
  return Math.min(...parts);
}

// Port of compare_to_control in Flagsmith's api/experimentation/stats.py:
// delta-method normal approximation of the relative lift.
const Z_95 = 1.959963984540054;

export function compareToControl(control: RawVariantStats, treatment: RawVariantStats): InferenceLike | null {
  if (control.n < 2 || treatment.n < 2) return null;
  const cMean = control.sum / control.n;
  const tMean = treatment.sum / treatment.n;
  if (cMean <= 0) return null;
  const variance = (s: RawVariantStats) => Math.max(0, (s.sum_squares - s.sum ** 2 / s.n) / (s.n - 1));
  const lift = (tMean - cMean) / cMean;
  const v =
    variance(treatment) / (treatment.n * cMean ** 2) +
    (tMean ** 2 * variance(control)) / (control.n * cMean ** 4);
  const se = Math.sqrt(v);
  if (se === 0) {
    const certainty = lift === 0 ? 0.5 : lift > 0 ? 1 : 0;
    return { lift, ci_low: lift, ci_high: lift, chance_to_win: certainty };
  }
  return {
    lift,
    ci_low: lift - Z_95 * se,
    ci_high: lift + Z_95 * se,
    chance_to_win: normalCdf(lift / se),
  };
}

// Abramowitz–Stegun 7.1.26 erf approximation (|error| < 1.5e-7).
function normalCdf(x: number): number {
  const z = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * z);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t *
      Math.exp(-z * z);
  return x >= 0 ? 0.5 * (1 + y) : 0.5 * (1 - y);
}

export function pct(x: number | null | undefined, digits = 0): string {
  if (x === null || x === undefined || Number.isNaN(x)) return "–";
  return `${(x * 100).toFixed(digits)}%`;
}

export function rate(a: ArmStats | null): string {
  if (!a || a.n === 0) return "–";
  return `${a.conversions}/${a.n} (${pct(a.conversions / a.n)})`;
}
