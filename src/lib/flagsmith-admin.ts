// Thin client for the Flagsmith Admin REST API, used by the results page and
// by the "Ship the winner" agent. Endpoints were taken from the Flagsmith
// source (api/experimentation/views.py, api/environments/urls.py,
// api/projects/urls.py) because the experiment lifecycle (start, complete,
// rollout) is not exposed through the Flagsmith MCP server (issue #9158).
//
// No `server-only` import here: the agent runs this file directly under Node.

export type ExperimentStatus = "created" | "running" | "paused" | "completed";

export interface MvOption {
  id: number;
  key: string | null;
  type: string;
  string_value: string | null;
  default_percentage_allocation: number;
}

export interface Feature {
  id: number;
  name: string;
  type: string;
  initial_value: string | null;
  multivariate_options: MvOption[];
}

export interface Segment {
  id: number;
  name: string;
}

export interface Metric {
  id: number;
  name: string;
  aggregation: string;
  direction: string;
  definition: { version: number; event: string };
}

export interface ExperimentRollout {
  enabled: boolean;
  rollout_percentage: number;
  feature_state_value: { type: string; value: string };
  multivariate_feature_state_values: {
    multivariate_feature_option: number;
    percentage_allocation: number;
  }[];
  audience?: { match: string; segments: { id: number; name: string }[] };
}

export interface Experiment {
  id: number;
  name: string;
  hypothesis: string | null;
  status: ExperimentStatus;
  feature: { id: number; name: string; multivariate_options: MvOption[] } | number;
  metrics?: { id: number; metric: number; metric_name: string; expected_direction: string }[];
  started_at: string | null;
  ended_at: string | null;
  rollout_decision: string | null;
  rollout_variant: number | null;
  experiment_rollout?: ExperimentRollout | null;
}

export interface VariantStats {
  n: number;
  sum: number;
  sum_squares: number;
}

export interface Inference {
  lift: number;
  ci_low: number;
  ci_high: number;
  chance_to_win: number;
}

export interface MetricResult {
  metric_id: number;
  variants: Record<string, VariantStats>;
  inference: Record<string, Inference | null>;
}

export interface ResultsPayload {
  srm_p_value: number | null;
  metrics: MetricResult[];
}

export interface ExperimentResults {
  as_of: string | null;
  last_error_at: string | null;
  refresh_requested_at: string | null;
  payload: ResultsPayload | null;
  is_final: boolean;
}

export class FlagsmithApiError extends Error {
  constructor(
    public status: number,
    public path: string,
    public body: string,
  ) {
    super(`Flagsmith API ${status} on ${path}: ${body.slice(0, 500)}`);
  }
}

export interface AdminConfig {
  apiUrl: string;
  authHeader: string;
  environmentKey: string;
}

export type Mode = "live" | "simulation";

// "simulation" = a separate Flagsmith environment that only ever receives
// simulated raters (scripts/simulate.ts). Same project and admin key, so the
// flags and segments are shared, but experiments, metrics, events and results
// are per environment and never mix with the live one.
export function adminConfigFromEnv(env: NodeJS.ProcessEnv = process.env, mode: Mode = "live"): AdminConfig | null {
  const environmentKey = mode === "simulation" ? env.SIM_FLAGSMITH_ENVIRONMENT_KEY : env.FLAGSMITH_ENVIRONMENT_KEY;
  const apiKey = env.FLAGSMITH_ADMIN_API_KEY;
  const token = env.FLAGSMITH_ADMIN_TOKEN;
  if (!environmentKey || (!apiKey && !token)) return null;
  return {
    apiUrl: (env.FLAGSMITH_API_URL ?? "https://api.flagsmith.com/api/v1").replace(/\/+$/, ""),
    // Organisation API keys use "Api-Key"; personal access tokens use "Token".
    authHeader: apiKey ? `Api-Key ${apiKey}` : `Token ${token}`,
    environmentKey,
  };
}

export class FlagsmithAdmin {
  constructor(private cfg: AdminConfig) {}

  get environmentKey(): string {
    return this.cfg.environmentKey;
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${this.cfg.apiUrl}${path}`, {
      method,
      headers: {
        Authorization: this.cfg.authHeader,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
    const text = await res.text();
    if (!res.ok) throw new FlagsmithApiError(res.status, `${method} ${path}`, text);
    return (text ? JSON.parse(text) : null) as T;
  }

  private env(path: string): string {
    return `/environments/${this.cfg.environmentKey}${path}`;
  }

  // ---- environment / project -------------------------------------------

  getEnvironment(): Promise<{ id: number; name: string; project: number; api_key: string }> {
    return this.request("GET", this.env("/"));
  }

  // ---- features ----------------------------------------------------------

  async findFeature(projectId: number, name: string): Promise<Feature | null> {
    const page = await this.request<{ results: Feature[] }>(
      "GET",
      `/projects/${projectId}/features/?search=${encodeURIComponent(name)}&page_size=100`,
    );
    return page.results.find((f) => f.name === name) ?? null;
  }

  getFeature(projectId: number, featureId: number): Promise<Feature> {
    return this.request("GET", `/projects/${projectId}/features/${featureId}/`);
  }

  createFeature(
    projectId: number,
    body: { name: string; description: string; initial_value: string; default_enabled: boolean },
  ): Promise<Feature> {
    return this.request("POST", `/projects/${projectId}/features/`, {
      ...body,
      type: "MULTIVARIATE",
      project: projectId,
    });
  }

  // Keys must be set through the dedicated mv-options endpoint: the nested
  // `multivariate_options` field on feature create drops them (issue #9154),
  // and an unkeyed variation is not counted by Experimentation.
  createMvOption(
    projectId: number,
    featureId: number,
    body: { key: string; string_value: string },
  ): Promise<MvOption> {
    return this.request("POST", `/projects/${projectId}/features/${featureId}/mv-options/`, {
      type: "unicode",
      feature: featureId,
      default_percentage_allocation: 0,
      ...body,
    });
  }

  // ---- segments ----------------------------------------------------------

  async findSegment(projectId: number, name: string): Promise<Segment | null> {
    const page = await this.request<{ results: Segment[] }>(
      "GET",
      `/projects/${projectId}/segments/?q=${encodeURIComponent(name)}&page_size=100`,
    );
    return page.results.find((s) => s.name === name) ?? null;
  }

  createTraitSegment(
    projectId: number,
    name: string,
    trait: string,
    value: string,
  ): Promise<Segment> {
    return this.request("POST", `/projects/${projectId}/segments/`, {
      name,
      project: projectId,
      description: `Identities whose ${trait} trait is "${value}"`,
      rules: [
        {
          type: "ALL",
          rules: [
            {
              type: "ANY",
              rules: [],
              conditions: [{ property: trait, operator: "EQUAL", value }],
            },
          ],
          conditions: [],
        },
      ],
    });
  }

  // ---- metrics -----------------------------------------------------------

  async listMetrics(): Promise<Metric[]> {
    const page = await this.request<{ results: Metric[] } | Metric[]>(
      "GET",
      this.env("/experiment-metrics/?page_size=100"),
    );
    return Array.isArray(page) ? page : page.results;
  }

  createMetric(body: {
    name: string;
    description: string;
    event: string;
    aggregation: "occurrence" | "count" | "sum" | "mean";
    direction: "up" | "down" | "informational";
  }): Promise<Metric> {
    return this.request("POST", this.env("/experiment-metrics/"), {
      name: body.name,
      description: body.description,
      aggregation: body.aggregation,
      direction: body.direction,
      definition: { version: 1, event: body.event },
    });
  }

  // ---- experiments -------------------------------------------------------

  async listExperiments(): Promise<Experiment[]> {
    const page = await this.request<{ results: Experiment[] } | Experiment[]>(
      "GET",
      this.env("/experiments/?page_size=100"),
    );
    return Array.isArray(page) ? page : page.results;
  }

  getExperiment(id: number): Promise<Experiment> {
    return this.request("GET", this.env(`/experiments/${id}/`));
  }

  createExperiment(body: {
    feature: number;
    name: string;
    hypothesis: string;
    metrics: { metric: number; expected_direction: string }[];
    experiment_rollout: {
      enabled: boolean;
      rollout_percentage: number;
      feature_state_value: { type: "string"; value: string };
      multivariate_feature_state_values: {
        multivariate_feature_option: number;
        percentage_allocation: number;
      }[];
      audience: { match: "any" | "all"; segment_ids: number[] };
    };
  }): Promise<Experiment> {
    return this.request("POST", this.env("/experiments/"), body);
  }

  startExperiment(id: number): Promise<Experiment> {
    return this.request("POST", this.env(`/experiments/${id}/start/`), {});
  }

  setRollout(
    id: number,
    body: {
      enabled: boolean;
      rollout_percentage: number;
      feature_state_value: { type: string; value: string };
      multivariate_feature_state_values: {
        multivariate_feature_option: number;
        percentage_allocation: number;
      }[];
    },
  ): Promise<Experiment> {
    return this.request("PATCH", this.env(`/experiments/${id}/rollout/`), body);
  }

  // Ends the experiment and decides what the flag serves from now on.
  completeExperiment(
    id: number,
    decision: { rollout_decision: "control" } | { rollout_decision: "variant"; rollout_variant: number },
  ): Promise<Experiment> {
    return this.request("POST", this.env(`/experiments/${id}/complete/`), decision);
  }

  async getResults(id: number): Promise<ExperimentResults | null> {
    const r = await this.request<{ results: ExperimentResults | null }>(
      "GET",
      this.env(`/experiments/${id}/results/`),
    );
    return r.results;
  }

  // Asks Flagsmith to recompute results. Allowed once per 5 minutes per
  // experiment; returns false (instead of throwing) when throttled or when the
  // experiment has not started yet.
  async refreshResults(id: number): Promise<boolean> {
    try {
      await this.request("POST", this.env(`/experiments/${id}/results/refresh/`), {});
      return true;
    } catch (err) {
      if (err instanceof FlagsmithApiError && (err.status === 429 || err.status === 400)) {
        return false;
      }
      throw err;
    }
  }
}

export function featureIdOf(e: Experiment): number {
  return typeof e.feature === "number" ? e.feature : e.feature.id;
}

export function featureNameOf(e: Experiment): string | null {
  return typeof e.feature === "number" ? null : e.feature.name;
}
