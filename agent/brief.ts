// `pnpm agent brief` — the daily plain-English briefing, per user type.
// Asks Flagsmith to recompute results, then writes briefings/<date>.md. The
// numbers table is computed in code; the model only writes the prose around
// those numbers and is told not to invent any.

import { mkdirSync, writeFileSync } from "node:fs";
import { generateText } from "ai";
import { userTypeLabel } from "../src/lib/config";
import { loadTypeStates, type TypeState } from "../src/lib/experiments";
import type { FlagsmithAdmin } from "../src/lib/flagsmith-admin";
import { llmConfigured, getModel } from "../src/lib/llm";
import { HYPOTHESIS } from "../src/lib/preregistration";
import { suggest } from "../src/lib/shipping";
import { pct, rate } from "../src/lib/verdict";
import { bold, dim } from "./approve";

function facts(s: TypeState) {
  const v = s.solved;
  const u = s.understood;
  return {
    group: userTypeLabel(s.type),
    experiment_status: s.experiment?.status ?? "not created",
    results_as_of: s.results?.as_of ?? null,
    solved_rate_just_the_fix: rate(v.control),
    solved_rate_explain_why: rate(v.explain),
    verdict: v.kind,
    official_chance_explain_beats_fix: v.official ? pct(v.official.chance_to_win, 1) : null,
    preliminary_chance_explain_beats_fix: v.preliminary ? pct(v.preliminary.chance_to_win, 1) : null,
    understood_rate_just_the_fix: rate(u.control),
    understood_rate_explain_why: rate(u.explain),
    sample_ratio_mismatch_p: s.srmPValue,
    agent_suggestion: suggest(s).title,
  };
}

export async function brief(admin: FlagsmithAdmin): Promise<void> {
  const { states } = await loadTypeStates(admin, { refresh: true });
  const rows = states.map(facts);
  const date = new Date().toISOString().slice(0, 10);

  const table = [
    "| Group | Status | Solved: Just the fix | Solved: Explain why | Chance Explain why wins | Suggestion |",
    "|---|---|---|---|---|---|",
    ...rows.map(
      (r) =>
        `| ${r.group} | ${r.experiment_status} | ${r.solved_rate_just_the_fix} | ${r.solved_rate_explain_why} | ${
          r.official_chance_explain_beats_fix ?? (r.preliminary_chance_explain_beats_fix ? `${r.preliminary_chance_explain_beats_fix} (preliminary)` : "–")
        } | ${r.agent_suggestion} |`,
    ),
  ].join("\n");

  let prose = "";
  if (llmConfigured()) {
    const { text } = await generateText({
      model: getModel(),
      system:
        "You write a short daily briefing on an A/B test for a busy product team. Plain English, no jargon (say 'chance to win', not 'posterior'). One short paragraph per group, then one line on what to do today. Use ONLY the numbers in the facts; never invent or round differently. A 'preliminary' chance is below Flagsmith's sample floor and must never be described as a result. The rule: a version wins only at 95% chance or more.",
      prompt: `Hypothesis: ${HYPOTHESIS}\n\nFacts (JSON):\n${JSON.stringify(rows, null, 2)}`,
      maxOutputTokens: 800,
    });
    prose = text.trim();
  } else {
    prose = rows.map((r) => `**${r.group}:** ${r.agent_suggestion}.`).join("\n\n");
  }

  const md = `# Briefing ${date}\n\n${prose}\n\n${table}\n\n_Source: Flagsmith experiment results${
    rows[0]?.results_as_of ? `, as of ${rows[0].results_as_of}` : ""
  }. Decision rule: 95% chance to win._\n`;
  mkdirSync("briefings", { recursive: true });
  writeFileSync(`briefings/${date}.md`, md);
  console.log(md);
  console.log(dim(`Saved briefings/${date}.md`));
  console.log(bold("Run `pnpm agent ship` to act on any winners."));
}
