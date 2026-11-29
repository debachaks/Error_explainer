// Client-safe check for pasted credentials. Used in the browser (to warn
// before sending) and on the server (to refuse), so a key never reaches the
// model provider or the logs.

const PATTERNS: { name: string; re: RegExp }[] = [
  { name: "private key", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: "AWS access key", re: /\b(AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { name: "GitHub token", re: /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b|\bgithub_pat_[A-Za-z0-9_]{40,}\b/ },
  { name: "API key", re: /\bsk-[A-Za-z0-9_-]{20,}\b/ },
  { name: "Slack token", re: /\bxox[abposr]-[A-Za-z0-9-]{10,}\b/ },
  { name: "Google API key", re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { name: "Stripe key", re: /\b(sk|rk)_(live|test)_[A-Za-z0-9]{16,}\b/ },
  { name: "JWT", re: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/ },
  {
    name: "password in a connection string",
    re: /\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@]+:[^\s@/]{3,}@/i,
  },
  {
    name: "password or secret assignment",
    re: /\b(password|passwd|pwd|secret|api[_-]?key|access[_-]?token)\s*[:=]\s*["']?[^\s"']{6,}/i,
  },
];

// Returns e.g. "an API key" or "a GitHub token", or null when nothing matches.
export function findSecret(text: string): string | null {
  for (const p of PATTERNS) {
    if (p.re.test(text)) return `${/^[aeiou]/i.test(p.name) || p.name.startsWith("API") ? "an" : "a"} ${p.name}`;
  }
  return null;
}
