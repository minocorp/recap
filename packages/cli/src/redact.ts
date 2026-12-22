const REDACTION_PATTERNS: Array<[RegExp, string]> = [
  // OpenAI / Anthropic / Stripe / GitHub / Google / AWS tokens & keys
  [/\bsk-[a-zA-Z0-9_-]{16,}\b/g, "[REDACTED_KEY]"],
  [/\bAIza[0-9A-Za-z_-]{20,}\b/g, "[REDACTED_KEY]"],
  [/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g, "[REDACTED_TOKEN]"],
  [/\bAKIA[0-9A-Z]{16}\b/g, "[REDACTED_AWS_KEY]"],
  [/\bBearer\s+[A-Za-z0-9._-]{16,}\b/gi, "Bearer [REDACTED]"],
  [/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, "[REDACTED_JWT]"],
  // Emails
  [/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, "[REDACTED_EMAIL]"],
  // Home paths (macOS / Linux / Windows)
  [/\/Users\/[^/\s"']+/g, "~"],
  [/\/home\/[^/\s"']+/g, "~"],
  [/[A-Za-z]:\\Users\\[^\\\s"']+/g, "~"],
];

export function redactText(input: string, maxLen = 160): string {
  let out = input.replace(/\s+/g, " ").trim();
  for (const [pattern, replacement] of REDACTION_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  if (out.length > maxLen) {
    out = `${out.slice(0, maxLen - 1)}…`;
  }
  return out;
}

export function sanitizeProjectName(rawPathOrName: string | undefined): string | undefined {
  if (!rawPathOrName) return undefined;
  const cleaned = rawPathOrName
    .replace(/\\/g, "/")
    .replace(/\/+$/, "")
    .split("/")
    .filter(Boolean)
    .pop();
  if (!cleaned) return undefined;
  // Claude Code encodes directory paths like `-Users-mino-workspace-minocorp-recap`
  if (cleaned.startsWith("-") && cleaned.includes("-")) {
    const segs = cleaned.split("-").filter(Boolean);
    return segs[segs.length - 1] ?? cleaned;
  }
  return cleaned.slice(0, 60);
}
