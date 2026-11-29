// `pnpm agent start` — starts each created experiment and opens its rollout
// to 100% of its audience, after approval. Then reads the rollout back,
// because a split change through the API can report success without being
// applied (issue #9157).

import { USER_TYPES, flagNameFor } from "../src/lib/config";
import { pickExperiment } from "../src/lib/experiments";
import type { FlagsmithAdmin } from "../src/lib/flagsmith-admin";
import { approve, dim, green, log, red } from "./approve";

export async function start(admin: FlagsmithAdmin): Promise<void> {
  const all = await admin.listExperiments();
  for (const t of USER_TYPES) {
    const exp = pickExperiment(all, flagNameFor(t.id));
    if (!exp) {
      console.log(dim(`${t.label}: no experiment yet (run setup first)`));
      continue;
    }
    if (exp.status !== "created") {
      console.log(dim(`${t.label}: experiment ${exp.id} is ${exp.status}`));
      continue;
    }
    const detail = await admin.getExperiment(exp.id);
    const rollout = detail.experiment_rollout;
    if (!rollout) throw new Error(`Experiment ${exp.id} has no rollout configured`);

    const ok = await approve("start", `Start "${exp.name}"`, [
      `Starts experiment ${exp.id} and locks flag ${flagNameFor(t.id)}.`,
      `Raises the rollout from ${rollout.rollout_percentage}% to 100% of segment user_type_${t.id}, split 50/50.`,
      "Real users in this group start getting a version as soon as this is applied.",
    ]);
    if (!ok) continue;

    await admin.startExperiment(exp.id);
    await admin.setRollout(exp.id, {
      enabled: rollout.enabled,
      rollout_percentage: 100,
      feature_state_value: rollout.feature_state_value,
      multivariate_feature_state_values: rollout.multivariate_feature_state_values,
    });
    const after = await admin.getExperiment(exp.id);
    const r = after.experiment_rollout;
    const split = r?.multivariate_feature_state_values.map((v) => v.percentage_allocation).join("/");
    if (after.status === "running" && r?.rollout_percentage === 100) {
      console.log(green(`  ${t.label}: running, rollout 100%, variant allocation ${split}%`));
      log({ action: "start.verified", type: t.id, experiment: exp.id, rollout: 100, split });
    } else {
      console.log(red(`  ${t.label}: status ${after.status}, rollout ${r?.rollout_percentage}%. Check it in the dashboard.`));
      log({ action: "start.mismatch", type: t.id, experiment: exp.id, status: after.status, rollout: r?.rollout_percentage });
    }
  }
}
