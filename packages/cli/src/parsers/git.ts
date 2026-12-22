import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { readdir } from "node:fs/promises";
import path from "node:path";

export async function collectGitStats(
  roots: string[],
  year: number,
): Promise<{ commits: number; repos: number } | undefined> {
  if (roots.length === 0) return undefined;

  const repoDirs = new Set<string>();
  async function findRepos(dir: string, depth: number) {
    if (depth > 3 || !existsSync(dir)) return;
    if (existsSync(path.join(dir, ".git"))) {
      repoDirs.add(dir);
      return;
    }
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.isDirectory() && !entry.name.startsWith(".") && entry.name !== "node_modules") {
        await findRepos(path.join(dir, entry.name), depth + 1);
      }
    }
  }

  for (const r of roots) {
    await findRepos(r, 0);
  }

  if (repoDirs.size === 0) return undefined;

  let totalCommits = 0;
  let activeRepos = 0;
  const since = `${year}-01-01T00:00:00`;
  const until = `${year}-12-31T23:59:59`;

  for (const repo of repoDirs) {
    try {
      const out = execFileSync(
        "git",
        ["-C", repo, "rev-list", "--count", `--since=${since}`, `--until=${until}`, "HEAD"],
        { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
      ).trim();
      const count = Number.parseInt(out, 10);
      if (Number.isFinite(count) && count > 0) {
        totalCommits += count;
        activeRepos += 1;
      }
    } catch {
      // Skip non-HEAD or inaccessible repos
    }
  }

  if (totalCommits === 0) return undefined;
  return { commits: totalCommits, repos: activeRepos };
}
