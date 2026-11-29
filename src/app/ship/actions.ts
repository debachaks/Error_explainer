"use server";

import { isUserType } from "@/lib/config";
import { loadTypeStates } from "@/lib/experiments";
import { FlagsmithAdmin, adminConfigFromEnv, type Mode } from "@/lib/flagsmith-admin";
import { isPresenter } from "@/lib/presenter";
import { applySuggestion, suggest } from "@/lib/shipping";

export interface ApproveResult {
  ok: boolean;
  note: string;
}

// A person approved one group's suggestion on the Ship screen. The suggestion
// is recomputed here from fresh Flagsmith results (the browser only says which
// group), so an approval can only ever apply what the 95% rule allows today.
export async function approveSuggestion(type: string, mode: Mode = "live"): Promise<ApproveResult> {
  if (!(await isPresenter())) return { ok: false, note: "Only the presenter can approve changes." };
  if (!isUserType(type)) return { ok: false, note: "Unknown group." };
  if (mode !== "live" && mode !== "simulation") return { ok: false, note: "Unknown mode." };
  const cfg = adminConfigFromEnv(process.env, mode);
  if (!cfg) return { ok: false, note: "Flagsmith admin keys are not set." };

  const admin = new FlagsmithAdmin(cfg);
  const { states } = await loadTypeStates(admin);
  const state = states.find((s) => s.type === type)!;
  const s = suggest(state);

  if (s.action === "keep_testing" || s.action === "collecting") {
    console.log(JSON.stringify({ at: new Date().toISOString(), action: `web.ship.${mode}.${type}`, decision: "keep_testing" }));
    return { ok: true, note: "Test keeps running" };
  }
  if (!s.approvable) return { ok: false, note: s.title };

  const res = await applySuggestion(admin, s);
  console.log(
    JSON.stringify({ at: new Date().toISOString(), action: `web.ship.${mode}.${type}`, experiment: s.experimentId, ok: res.ok, detail: res.detail }),
  );
  return { ok: res.ok, note: res.detail };
}
