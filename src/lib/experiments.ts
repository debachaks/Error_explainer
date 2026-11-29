// Reads the per-user-type experiments and their results from Flagsmith.
// Shared by the reveal page and the agent (imports are relative so the agent
// can run this file under plain Node/tsx).

import { EVENTS, USER_TYPES, flagNameFor, type UserTypeId } from "./config";
import {
  featureNameOf,
  type Experiment,
  type ExperimentResults,
  type FlagsmithAdmin,
  type Metric,
} from "./flagsmith-admin";
import { verdictFromMetric, type Verdict } from "./verdict";

export interface TypeState {
  type: UserTypeId;
  flag: string;
  experiment: Experiment | null;
  results: ExperimentResults | null;
  solved: Verdict;
  understood: Verdict;
  srmPValue: number | null;
}

export interface MetricIds {
  solved: Metric | null;
  understood: Metric | null;
}

export async function findMetrics(admin: FlagsmithAdmin): Promise<MetricIds> {
  const metrics = await admin.listMetrics();
  return {
    solved: metrics.find((m) => m.definition?.event === EVENTS.solved) ?? null,
    understood: metrics.find((m) => m.definition?.event === EVENTS.understood) ?? null,
  };
}

// The experiment for a flag: the running one if any, else the most recent.
export function pickExperiment(all: Experiment[], flag: string): Experiment | null {
  const mine = all.filter((e) => featureNameOf(e) === flag);
  const rank = (e: Experiment) => (e.status === "running" ? 2 : e.status === "paused" ? 1 : 0);
  mine.sort((a, b) => rank(b) - rank(a) || b.id - a.id);
  return mine[0] ?? null;
}

export async function loadTypeStates(
  admin: FlagsmithAdmin,
  opts: { refresh?: boolean } = {},
): Promise<{ states: TypeState[]; metrics: MetricIds }> {
  const [metrics, all] = await Promise.all([findMetrics(admin), admin.listExperiments()]);

  const states = await Promise.all(
    USER_TYPES.map(async ({ id }): Promise<TypeState> => {
      const flag = flagNameFor(id);
      const experiment = pickExperiment(all, flag);
      let results: ExperimentResults | null = null;
      if (experiment && experiment.started_at) {
        if (opts.refresh && experiment.status !== "completed") {
          // Throttled to once per 5 minutes by Flagsmith; a refused refresh
          // just means we read the last computed results.
          await admin.refreshResults(experiment.id).catch(() => false);
        }
        results = await admin.getResults(experiment.id);
      }
      const payload = results?.payload ?? null;
      const byId = (m: Metric | null) =>
        m ? payload?.metrics.find((r) => r.metric_id === m.id) : undefined;
      return {
        type: id,
        flag,
        experiment,
        results,
        solved: verdictFromMetric(byId(metrics.solved)),
        understood: verdictFromMetric(byId(metrics.understood)),
        srmPValue: payload?.srm_p_value ?? null,
      };
    }),
  );
  return { states, metrics };
}
