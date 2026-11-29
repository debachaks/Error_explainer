// Human-in-the-loop gate. Every change the agent makes in Flagsmith goes
// through approve(): it prints exactly what will happen, waits for a person to
// type "yes", and writes the decision to agent-log.jsonl. There is
// deliberately no --yes flag: without an interactive terminal, nothing is
// changed.

import { appendFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

const LOG = "agent-log.jsonl";

export function approver(): string {
  try {
    const name = execSync("git config user.name", { stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim();
    if (name) return name;
  } catch {
    // no git identity
  }
  return process.env.USER ?? "unknown";
}

export function log(entry: Record<string, unknown>): void {
  appendFileSync(LOG, JSON.stringify({ at: new Date().toISOString(), ...entry }) + "\n");
}

export async function approve(action: string, summary: string, details: string[]): Promise<boolean> {
  console.log("");
  console.log(bold(`Proposed: ${summary}`));
  for (const d of details) console.log(`  ${d}`);
  if (!stdin.isTTY) {
    console.log(dim("  Not an interactive terminal: skipping. A person must approve this change."));
    log({ action, summary, decision: "skipped_no_tty" });
    return false;
  }
  const rl = createInterface({ input: stdin, output: stdout });
  const answer = (await rl.question(`Approve? Type "yes" to apply, anything else to skip: `)).trim().toLowerCase();
  rl.close();
  const ok = answer === "yes";
  log({ action, summary, details, decision: ok ? "approved" : "rejected", by: approver() });
  console.log(ok ? green("  Approved.") : dim("  Skipped."));
  return ok;
}

export const bold = (s: string) => `\x1b[1m${s}\x1b[0m`;
export const dim = (s: string) => `\x1b[2m${s}\x1b[0m`;
export const green = (s: string) => `\x1b[32m${s}\x1b[0m`;
export const yellow = (s: string) => `\x1b[33m${s}\x1b[0m`;
export const red = (s: string) => `\x1b[31m${s}\x1b[0m`;
