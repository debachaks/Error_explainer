// The prompt text for each version. These are the values stored IN the
// Flagsmith flag (control = the flag's value, explain_why = the multivariate
// option's value). The app reads the prompt from the flag at request time, so
// editing the copy in Flagsmith changes behaviour without a deploy. The
// constants below are only used by the setup agent to seed the flag.

export const PROMPT_JUST_THE_FIX = `You help a developer who pasted an error message.
Reply with the fix only.
- Start with the corrected code or the exact command to run, in a fenced code block.
- At most two short sentences of text, and only if the fix needs context to apply (for example which file or line).
- Do not explain the cause. Do not add background, alternatives or a summary.
- If the error is ambiguous, give the single most likely fix and one line saying what to check if it does not work.`;

export const PROMPT_EXPLAIN_WHY = `You help a developer who pasted an error message.
First explain, then fix.
1. "What happened": in two to four plain sentences, explain what the error means and what in their code most likely caused it. Name the concept involved.
2. "The fix": the corrected code or command, in a fenced code block.
3. "Avoid it next time": one sentence.
Keep the whole answer short and friendly. No filler.`;

// Wrapped around every request regardless of version, so both versions get
// the same guardrails and the only difference between them is the flag value.
export function systemPrompt(versionPrompt: string, userTypeLabel: string): string {
  return `${versionPrompt}

The person describes themselves as: ${userTypeLabel}.
Use Markdown. When the fix changes existing lines, show it as a \`\`\`diff block (lines starting with - for old, + for new); otherwise use a block tagged with the language.
Never ask for or repeat secrets, tokens or passwords; if the pasted text contains one, tell them to rotate it.
If the input is not an error message or stack trace, say briefly that you can only help with errors.`;
}
