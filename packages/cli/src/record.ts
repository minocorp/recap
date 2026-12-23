// Puts every agent's log together into one record of the year. Runs only on the person's own computer.
import { stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Worker } from "node:worker_threads";
import { parseAntigravity } from "./parsers/antigravity.js";
import { parseCursor } from "./parsers/cursor.js";
import { parseExportArchive } from "./parsers/export-archive.js";
import { splitEnvPaths, streamJsonLines, toNumber, walkFiles } from "./parsers/fs-utils.js";
import { parseGeminiCli } from "./parsers/gemini-cli.js";
import { parseOpenCode } from "./parsers/opencode.js";
import { folderName, scan, type Found, type LogFile, type Said, type Used } from "./scan.js";
import { remember, type Counts } from "./counts.js";

export interface Tokens {
  total: number;
  /** The part that was the same context being read again */
  reread: number;
  from: number;
  to: number;
  /** Message time: tokens it set off, and how long that took in milliseconds */
  spent: Record<number, [tokens: number, took: number]>;
}

export interface YearRecord {
  year: number;
  /** [time, message, folder] */
  rows: Array<[t: number, text: string, folder: string]>;
  tokens: Tokens | null;
}

export interface ReadOptions {
  home: string;
  year?: number;
  exportPath?: string;
  /** Where counts are kept between runs. Left out, nothing is saved. */
  keepIn?: string;
  onProgress?: (share: number) => void;
}

const HOUR = 36e5;
const INLINE_BYTES = 64 * 1024 * 1024;

async function logFiles(home: string): Promise<Array<LogFile & { size: number }>> {
  const claude = splitEnvPaths(process.env.CLAUDE_CONFIG_DIR, [path.join(home, ".claude"), path.join(home, ".config", "claude")]);
  const codex = splitEnvPaths(process.env.CODEX_HOME, [path.join(home, ".codex")]);
  const isLog = (f: string) => f.endsWith(".jsonl");
  const [a, b] = await Promise.all([
    walkFiles(claude.map((d) => path.join(d, "projects")), isLog),
    walkFiles(codex.flatMap((d) => [path.join(d, "sessions"), path.join(d, "archived_sessions")]), isLog),
  ]);
  const files: LogFile[] = [...a.map((p) => ({ agent: "claude" as const, path: p })), ...b.map((p) => ({ agent: "codex" as const, path: p }))];
  return Promise.all(files.map(async (f) => ({ ...f, size: await stat(f.path).then((s) => s.size, () => 0) })));
}

/** What was typed into the terminal. Unlike full logs, these files are kept all year. */
async function typedHistory(home: string): Promise<Said[]> {
  const said: Said[] = [];
  const add = (time: unknown, text: unknown, session: unknown, project: unknown) => {
    const n = toNumber(time);
    const words = typeof text === "string" ? text.trim() : "";
    if (n && words) said.push({ t: n > 1e11 ? n : n * 1000, text: words, folder: folderName(typeof project === "string" ? project : "", home), session: String(session ?? ""), typed: false });
  };
  const claude = splitEnvPaths(process.env.CLAUDE_CONFIG_DIR, [path.join(home, ".claude")]);
  const codex = splitEnvPaths(process.env.CODEX_HOME, [path.join(home, ".codex")]);
  for (const f of await walkFiles(claude.map((d) => path.join(d, "history.jsonl")), () => true)) await streamJsonLines(f, (r) => add(r.timestamp, r.display, r.sessionId, r.project));
  for (const f of await walkFiles(codex.map((d) => path.join(d, "history.jsonl")), () => true)) await streamJsonLines(f, (r) => add(r.ts, r.text, r.session_id, ""));
  return said;
}

/** Splits the logs into shares of about the same size and reads them side by side. */
async function scanAll(files: Array<LogFile & { size: number }>, home: string, onProgress?: (share: number) => void): Promise<Found[]> {
  let done = 0;
  const tick = () => onProgress?.(++done / files.length);
  const bytes = files.reduce((a, f) => a + f.size, 0);
  if (bytes < INLINE_BYTES) return [await scan(files, home, tick)];

  const shares = Array.from({ length: Math.min(4, Math.max(1, os.availableParallelism() - 1)) }, () => ({ size: 0, files: [] as LogFile[] }));
  for (const f of [...files].sort((a, b) => b.size - a.size)) {
    const least = shares.reduce((a, b) => (b.size < a.size ? b : a));
    least.files.push({ agent: f.agent, path: f.path });
    least.size += f.size;
  }
  return Promise.all(
    shares.map(
      (share) =>
        new Promise<Found>((resolve, reject) => {
          const worker = new Worker(new URL(import.meta.url), { workerData: { recapScan: share.files, home } });
          worker.on("message", (m: Found | "file") => (m === "file" ? tick() : resolve(m)));
          worker.once("error", reject);
          worker.once("exit", (code) => code && reject(new Error(`Reading logs stopped early (${code}).`)));
        }),
    ),
  );
}

/** Everything an agent did after a message, until the next one in that session, was set off by it. */
export function count(said: Said[], used: Iterable<Used>, year: number): Counts {
  const bySession = new Map<string, Said[]>();
  for (const s of said) {
    const list = bySession.get(s.session);
    if (list) list.push(s);
    else bySession.set(s.session, [s]);
  }
  for (const list of bySession.values()) list.sort((a, b) => a.t - b.t);

  const counts: Counts = { hours: {}, spent: {} };
  for (const [, session, t, tokens, reread] of used) {
    if (new Date(t).getFullYear() !== year) continue;
    const hour = Math.floor(t / HOUR);
    const h = (counts.hours[hour] ??= [0, 0]);
    h[0] += tokens;
    h[1] += reread;
    const by = bySession.get(session)?.findLast((s) => s.t <= t);
    // A slash command is not something you said, so what it used stays unmatched.
    if (!by || by.text.startsWith("/")) continue;
    const s = (counts.spent[by.t] ??= [0, 0]);
    s[0] += tokens;
    s[1] = Math.max(s[1], t - by.t);
  }
  return counts;
}

function addUp(counts: Counts): Tokens | null {
  const hours = Object.entries(counts.hours);
  let total = 0;
  let reread = 0;
  let from = Infinity;
  let to = 0;
  for (const [hour, [n, again]] of hours) {
    total += n;
    reread += again;
    from = Math.min(from, Number(hour) * HOUR);
    to = Math.max(to, Number(hour) * HOUR);
  }
  return total ? { total, reread, from, to, spent: counts.spent } : null;
}

export async function readYear(opts: ReadOptions): Promise<YearRecord> {
  const { home } = opts;
  const [history, files] = await Promise.all([typedHistory(home), logFiles(home)]);
  const parts = await scanAll(files, home, opts.onProgress);

  const known = new Set(history.map((s) => s.session));
  const folders = new Map(parts.flatMap((p) => p.folders));
  for (const s of history) if (!s.folder) s.folder = folders.get(s.session) ?? "";
  const said = [...history];
  for (const part of parts) for (const s of part.said) if (!s.typed || !known.has(s.session)) said.push(s);

  // A forked session repeats the replies it was forked from.
  const used = new Map<string, Used>();
  for (const part of parts) {
    for (const u of part.used) {
      const old = used.get(u[0]);
      if (!old || old[3] < u[3]) used.set(u[0], u);
    }
  }

  // What a helper used was set off by the message that started it.
  const parents = new Map(parts.flatMap((p) => p.parents));
  for (const u of used.values()) for (let i = 0; i < 20 && parents.has(u[1]); i++) u[1] = parents.get(u[1])!;

  let latest = 0;
  for (const s of said) latest = Math.max(latest, s.t);
  for (const u of used.values()) latest = Math.max(latest, u[2]);
  const year = opts.year ?? new Date(latest || Date.now()).getFullYear();

  const parserOpts = { year, homeDir: home, exportPath: opts.exportPath };
  const others = (await Promise.all([parseGeminiCli(parserOpts), parseAntigravity(parserOpts), parseOpenCode(parserOpts), parseCursor(parserOpts), parseExportArchive(parserOpts)])).flat();
  others.forEach((e, i) => {
    const t = e.timestamp.getTime();
    const session = `${e.agent}:${e.sessionId}`;
    if (e.isUserPrompt && e.text) said.push({ t, text: e.text, folder: e.projectHint ?? "", session, typed: false });
    const tokens = e.inputTokens + e.outputTokens + e.cacheReadTokens + e.cacheWriteTokens;
    // Guesses from text length would be mixed in with real counts, so they are left out.
    if (tokens && !e.isEstimated) used.set(`${session}:${i}`, [`${session}:${i}`, session, t, tokens, e.cacheReadTokens]);
  });

  const counts = await remember(count(said, used.values(), year), year, opts.keepIn);
  const seen = new Set<string>();
  const rows: YearRecord["rows"] = [];
  for (const s of said.sort((a, b) => a.t - b.t)) {
    const key = `${s.t}:${s.text}`;
    if (s.text.startsWith("/") || new Date(s.t).getFullYear() !== year || seen.has(key)) continue;
    seen.add(key);
    rows.push([s.t, s.text, s.folder]);
  }
  return { year, rows, tokens: addUp(counts) };
}
