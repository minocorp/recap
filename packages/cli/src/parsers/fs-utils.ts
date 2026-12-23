import { createReadStream, existsSync } from "node:fs";
import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import readline from "node:readline";

export async function walkFiles(
  roots: string[],
  predicate: (filePath: string) => boolean,
  maxDepth = 8,
): Promise<string[]> {
  const results: string[] = [];

  async function visit(dir: string, depth: number) {
    if (depth > maxDepth || !existsSync(dir)) return;
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === "node_modules" || entry.name === ".git") continue;
        await visit(full, depth + 1);
      } else if (entry.isFile() && predicate(full)) {
        results.push(full);
      }
    }
  }

  for (const root of roots) {
    if (!root || !existsSync(root)) continue;
    try {
      const st = await stat(root);
      if (st.isFile()) {
        if (predicate(root)) results.push(root);
      } else if (st.isDirectory()) {
        await visit(root, 0);
      }
    } catch {
      // Ignore unreadable paths
    }
  }

  return results;
}

export async function streamJsonLines(
  filePath: string,
  onRecord: (record: Record<string, unknown>) => void,
  wanted: (line: string) => boolean = () => true,
): Promise<void> {
  const stream = createReadStream(filePath, { encoding: "utf8" });
  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });
  try {
    for await (const line of rl) {
      const trimmed = line.trim();
      if (!trimmed || trimmed[0] !== "{" || !wanted(trimmed)) continue;
      try {
        const parsed = JSON.parse(trimmed) as unknown;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          onRecord(parsed as Record<string, unknown>);
        }
      } catch {
        // Skip malformed partial lines
      }
    }
  } finally {
    rl.close();
    stream.destroy();
  }
}

export function parseTimestamp(value: unknown): Date | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    // Handle both seconds and milliseconds epoch
    const ms = value > 1e12 ? value : value * 1000;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof value === "string" && value.trim()) {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

export function toNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;
}

export function splitEnvPaths(envVal: string | undefined, defaults: string[]): string[] {
  if (!envVal || !envVal.trim()) return defaults;
  return envVal
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
}
