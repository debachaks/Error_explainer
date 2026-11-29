import "server-only";
import { VARIANTS, userTypeLabel, type UserTypeId, type VariantKey } from "./config";
import { loadTypeStates, type TypeState } from "./experiments";
import { FlagsmithAdmin, adminConfigFromEnv, type Mode } from "./flagsmith-admin";
import { loadPredictions, type PredictionRecord } from "./predictions";
import { suggest, type Suggestion } from "./shipping";
import type { VerdictKind } from "./verdict";

export const DISPLAY_ORDER: UserTypeId[] = ["senior", "junior", "student"];

export const INITIALS: Record<UserTypeId, string> = { senior: "SR", junior: "JR", student: "ST" };

export interface RevealRow {
  type: UserTypeId;
  label: string;
  fixRate: number | null; // % of "Just the fix" developers who clicked "This solved it"
  whyRate: number | null;
  fixN: number;
  whyN: number;
  kind: VerdictKind;
  winner: VariantKey | null;
  chance: number | null; // % chance the leader wins
  leader: string | null;
  preliminary: boolean;
  guess: string | null;
  mark: "right" | "wrong" | "none";
}

export interface RevealData {
  configured: boolean;
  error: string | null;
  rows: RevealRow[];
  suggestions: Suggestion[];
  totalDevelopers: number;
  asOf: string | null;
  predictions: PredictionRecord | null;
}

const rateOf = (a: { n: number; conversions: number } | null) =>
  a && a.n > 0 ? Math.round((a.conversions / a.n) * 100) : null;

function toRow(state: TypeState, predictions: PredictionRecord | null): RevealRow {
  const v = state.solved;
  const inf = v.official ?? v.preliminary;
  const p = inf?.chance_to_win ?? null; // chance Explain why beats Just the fix
  const explainLeads = p !== null && p >= 0.5;
  const pick = predictions?.predictions[state.type]?.pick ?? null;
  return {
    type: state.type,
    label: userTypeLabel(state.type),
    fixRate: rateOf(v.control),
    whyRate: rateOf(v.explain),
    fixN: v.control?.n ?? 0,
    whyN: v.explain?.n ?? 0,
    kind: v.kind,
    winner: v.winner,
    chance: p === null ? null : Math.floor((explainLeads ? p : 1 - p) * 100), // floor: 94.6% must not read as 95%
    leader: p === null ? null : explainLeads ? VARIANTS.explain.label : VARIANTS.control.label,
    preliminary: !v.official && Boolean(v.preliminary),
    guess: pick ? (pick === VARIANTS.explain.key ? VARIANTS.explain.label : VARIANTS.control.label) : null,
    mark: v.winner && pick ? (v.winner === pick ? "right" : "wrong") : "none",
  };
}

export async function loadReveal(opts: { refresh?: boolean; mode?: Mode } = {}): Promise<RevealData> {
  const predictions = await loadPredictions();
  const cfg = adminConfigFromEnv(process.env, opts.mode ?? "live");
  if (!cfg) {
    return { configured: false, error: null, rows: [], suggestions: [], totalDevelopers: 0, asOf: null, predictions };
  }
  try {
    const { states } = await loadTypeStates(new FlagsmithAdmin(cfg), opts);
    const ordered = DISPLAY_ORDER.map((t) => states.find((s) => s.type === t)!);
    const rows = ordered.map((s) => toRow(s, predictions));
    return {
      configured: true,
      error: null,
      rows,
      suggestions: ordered.map(suggest),
      totalDevelopers: rows.reduce((sum, r) => sum + r.fixN + r.whyN, 0),
      asOf: ordered.map((s) => s.results?.as_of ?? null).filter(Boolean).sort().at(-1) ?? null,
      predictions,
    };
  } catch (err) {
    console.error("[reveal] could not load Flagsmith results", err);
    return {
      configured: true,
      error: "Could not reach Flagsmith for results.",
      rows: [],
      suggestions: [],
      totalDevelopers: 0,
      asOf: null,
      predictions,
    };
  }
}

const GROUP_WORD: Record<UserTypeId, string> = { senior: "Seniors", junior: "Juniors", student: "Students" };

export function headlineParts(rows: RevealRow[]): { who: string; version: string; isWhy: boolean }[] {
  return rows
    .filter((r) => r.kind === "winner" && r.winner)
    .map((r) => ({
      who: GROUP_WORD[r.type],
      version: r.winner === "explain_why" ? VARIANTS.explain.label : VARIANTS.control.label,
      isWhy: r.winner === "explain_why",
    }));
}
