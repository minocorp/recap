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
