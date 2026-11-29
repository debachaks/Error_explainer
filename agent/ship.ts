// `pnpm agent ship` — for each group whose result clears the 95% rule,
// explains why, asks a person to approve, then completes the experiment in
// Flagsmith with the winning version. Groups that are too close to call or
// still collecting are reported and left running.

import { loadTypeStates } from "../src/lib/experiments";
import type { FlagsmithAdmin } from "../src/lib/flagsmith-admin";
import { applySuggestion, suggest } from "../src/lib/shipping";
import { approve, bold, dim, green, log, red } from "./approve";

export async function ship(admin: FlagsmithAdmin): Promise<void> {
  const { states } = await loadTypeStates(admin, { refresh: true });
  for (const state of states) {
    const s = suggest(state);
    console.log(`\n${bold(s.label)}: ${s.title}`);
    console.log(dim(`  ${s.reason}`));
    if (!s.approvable) continue;

    const ok = await approve(`ship.${s.type}`, s.title, [
      s.reason,
      `Completes experiment ${s.experimentId} in Flagsmith and serves the winner to every identity in segment user_type_${s.type}.`,
      "This ends the test for this group; Flagsmith does not allow restarting a completed experiment.",
    ]);
    if (!ok) continue;
    const res = await applySuggestion(admin, s);
    console.log(res.ok ? green(`  ${res.detail}`) : red(`  ${res.detail}`));
    log({ action: `ship.${s.type}.result`, experiment: s.experimentId, ok: res.ok, detail: res.detail });
  }
}
