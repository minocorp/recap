const REDACTION_PATTERNS: Array<[RegExp, string]> = [
  // Private key blocks
  [/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g, "[REDACTED_PRIVATE_KEY]"],
  // Database / service connection strings with credentials
  [/\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|amqp):\/\/[^\s"']+/gi, "[REDACTED_CONN_URI]"],
  // API keys & platform tokens
  [/\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}\b/g, "[REDACTED_KEY]"],
  [/\bsk-[a-zA-Z0-9_-]{16,}\b/g, "[REDACTED_KEY]"],
  [/\bAIza[0-9A-Za-z_-]{20,}\b/g, "[REDACTED_KEY]"],
  [/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g, "[REDACTED_TOKEN]"],
  [/\bglpat-[A-Za-z0-9_-]{16,}\b/g, "[REDACTED_TOKEN]"],
  [/\bxox[baprs]-[A-Za-z0-9-]{16,}\b/g, "[REDACTED_TOKEN]"],
  [/\b(?:npm|pypi|hf|r8)_[A-Za-z0-9_-]{16,}\b/g, "[REDACTED_TOKEN]"],
  [/\bAKIA[0-9A-Z]{16}\b/g, "[REDACTED_AWS_KEY]"],
  [/\bBearer\s+[A-Za-z0-9._-]{16,}\b/gi, "Bearer [REDACTED]"],
  [/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, "[REDACTED_JWT]"],
  // Generic inline key/password assignments
  [/\b(?:password|passwd|secret|api[_-]?key|access[_-]?token)\s*[:=]\s*["']?[^\s"',;]{6,}["']?/gi, "[REDACTED_SECRET]"],
  // Emails
  [/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, "[REDACTED_EMAIL]"],
  // IPv4 addresses
  [/\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g, "[REDACTED_IP]"],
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

const COMMON_ROOT_SEGMENTS = new Set([
  "users",
  "home",
  "workspace",
  "workspaces",
  "projects",
  "project",
  "code",
  "dev",
  "src",
  "repos",
  "repo",
  "documents",
  "desktop",
  "github",
  "work",
]);

export function sanitizeProjectName(rawPathOrName: string | undefined): string | undefined {
  if (!rawPathOrName) return undefined;
  const cleaned = rawPathOrName
    .replace(/\\/g, "/")
    .replace(/\/+$/, "")
    .split("/")
    .filter(Boolean)
    .pop();
  if (!cleaned) return undefined;

  // Claude Code encodes directory paths like `-Users-mino-workspace-minocorp-repy-fit`
  if (cleaned.startsWith("-") && cleaned.includes("-")) {
    const segs = cleaned.split("-").filter(Boolean);
    // Drop leading Users/<username>/<common-root>/... while keeping hyphenated repo names intact
    let startIdx = 0;
    if (segs.length >= 2 && (segs[0]?.toLowerCase() === "users" || segs[0]?.toLowerCase() === "home")) {
      startIdx = 2; // skip Users + username
    }
    while (startIdx < segs.length - 1 && COMMON_ROOT_SEGMENTS.has(segs[startIdx]!.toLowerCase())) {
      startIdx += 1;
    }
    // If there's an org folder + repo (e.g. minocorp-repy-fit), take up to the tail after org when > 2 segments
    const tail = segs.slice(startIdx);
    if (tail.length === 0) return segs[segs.length - 1]?.slice(0, 60);
    return tail.join("-").slice(0, 60);
  }
  return cleaned.slice(0, 60);
}
