// Reads agent logs line by line and keeps two things: what a person said, and how many tokens each reply used.
import path from "node:path";
import { parseTimestamp, streamJsonLines, toNumber } from "./parsers/fs-utils.js";

export interface Said {
  t: number;
  text: string;
  folder: string;
  session: string;
  /** Already listed in the agent's own prompt history when its session appears there */
  typed: boolean;
}

/** [reply id, session, time, tokens, tokens that were only re-read] */
export type Used = [id: string, session: string, t: number, tokens: number, reread: number];

export interface Found {
  said: Said[];
  used: Used[];
  /** Which folder a Codex session ran in, because its prompt history does not say */
  folders: Array<[session: string, folder: string]>;
  /** Which Codex session started another one as its helper */
  parents: Array<[session: string, parent: string]>;
}

export interface LogFile {
  agent: "claude" | "codex";
  path: string;
}

type Row = Record<string, unknown>;
const isRow = (v: unknown): v is Row => typeof v === "object" && v !== null && !Array.isArray(v);
const row = (v: unknown): Row => (isRow(v) ? v : {});
const str = (v: unknown): string => (typeof v === "string" ? v : "");

/** A worktree belongs to the folder it was made from, and the home folder is not a project. */
export function folderName(dir: string, home: string): string {
  const at = dir.replace(/[\\/]\.claude[\\/]worktrees[\\/].*/, "").replace(/[\\/]+$/, "");
  return !at || at === home ? "" : (at.split(/[\\/]/).pop() ?? "");
}

/** Takes out what the app put around a message, such as reminders and pasted files. */
export function ownWords(content: unknown): string {
  const parts = typeof content === "string" ? [content] : Array.isArray(content) ? content.filter(isRow).map((p) => (p.type === "text" ? str(p.text) : "")) : [];
  return parts
    .join("\n")
    .replace(/<([a-z][\w-]*)\b[^>]*>[\s\S]*?<\/\1>/g, "")
    .trim();
}

function readClaudeRow(rec: Row, state: { folder: string }, found: Found, seen: Map<string, Used>, home: string) {
  const message = row(rec.message);
  const session = str(rec.sessionId);
  const t = parseTimestamp(rec.timestamp)?.getTime();
  if (!t) return;
  if (!state.folder) state.folder = folderName(str(rec.cwd), home);

  if (rec.type === "assistant" && isRow(message.usage)) {
    const u = message.usage;
    const reread = toNumber(u.cache_read_input_tokens);
    const tokens = toNumber(u.input_tokens) + toNumber(u.cache_creation_input_tokens) + reread + toNumber(u.output_tokens);
    // One reply is logged several times while it streams. Keep its first time and its largest count.
    const id = str(message.id) || str(rec.uuid);
    const old = seen.get(id);
    seen.set(id, [id, old?.[1] ?? session, old?.[2] ?? t, Math.max(tokens, old?.[3] ?? 0), Math.max(reread, old?.[4] ?? 0)]);
    return;
  }

  if (rec.type !== "user" || rec.isMeta || rec.isSidechain || rec.isCompactSummary) return;
  const entry = str(rec.entrypoint);
  // Scripts that call the agent are not the person talking to it.
  if (entry.startsWith("sdk")) return;
  const from = isRow(rec.origin) ? str(rec.origin.kind) : "";
  if (from && from !== "human") return;
  const raw = message.content;
  const command = typeof raw === "string" && /^\s*<command-/.test(raw);
  const text = command ? "/" : ownWords(raw);
  if (!text || text.startsWith("[Request interrupted")) return;
  found.said.push({ t, text, folder: state.folder, session, typed: entry === "cli" || entry === "" });
}

interface CodexState {
  session: string;
  folder: string;
  sum: number;
  own: boolean;
  started: boolean;
  /** Time of the last copied line while the history of another session is being skipped, otherwise 0 */
  copied: number;
}

function readCodexRow(rec: Row, state: CodexState, found: Found, home: string) {
  const payload = isRow(rec.payload) ? rec.payload : rec;
  const t = parseTimestamp(rec.timestamp)?.getTime();
  if (rec.type === "session_meta") {
    const id = str(payload.id);
    if (state.started) {
      // A forked session starts with a copy of the one it came from, all stamped with the time of the fork.
      if (id && id !== state.session) state.copied ||= t ?? 0;
      return;
    }
    state.started = true;
    state.session = id || state.session;
    state.folder = folderName(str(payload.cwd), home);
    // Runs started by a script, a schedule or another agent carry no message from the person.
    const helper = isRow(payload.source);
    state.own = !helper && payload.source !== "exec" && payload.thread_source !== "automation" && payload.originator !== "Claude Code";
    found.folders.push([state.session, state.folder]);
    const parent = str(payload.parent_thread_id) || str(payload.forked_from_id);
    if (helper && parent) found.parents.push([state.session, parent]);
    return;
  }
  if (!t || rec.type !== "event_msg") return;
  if (state.copied) {
    if (t - state.copied <= 1000) {
      state.copied = t;
      state.sum = Math.max(state.sum, toNumber(row(row(payload.info).total_token_usage).total_tokens));
      return;
    }
    state.copied = 0;
  }
  if (payload.type === "user_message") {
    const text = ownWords(payload.message);
    if (text && state.own) found.said.push({ t, text, folder: state.folder, session: state.session, typed: true });
    return;
  }
  if (payload.type !== "token_count") return;
  const info = row(payload.info);
  const sum = toNumber(row(info.total_token_usage).total_tokens);
  const last = row(info.last_token_usage);
  // The same running total is reported more than once.
  if (sum && sum <= state.sum) return;
  const tokens = toNumber(last.total_tokens) || toNumber(last.input_tokens) + toNumber(last.output_tokens) || sum - state.sum;
  if (sum) state.sum = sum;
  if (tokens > 0) found.used.push([`${state.session}:${sum || t}`, state.session, t, tokens, toNumber(last.cached_input_tokens)]);
}

export async function scan(files: LogFile[], home: string, onFile?: () => void): Promise<Found> {
  const found: Found = { said: [], used: [], folders: [], parents: [] };
  const seen = new Map<string, Used>();
  for (const file of files) {
    if (file.agent === "claude") {
      const state = { folder: "" };
      // Tool output makes up most of a log. Skip it before parsing.
      const wanted = (line: string) => line.includes('"usage"') || (line.includes('"type":"user"') && !line.includes('"type":"tool_result"'));
      await streamJsonLines(file.path, (rec) => readClaudeRow(rec, state, found, seen, home), wanted);
    } else {
      const state: CodexState = { session: path.basename(file.path, ".jsonl"), folder: "", sum: 0, own: true, started: false, copied: 0 };
      const wanted = (line: string) => line.includes('"session_meta"') || line.includes('"event_msg"');
      await streamJsonLines(file.path, (rec) => readCodexRow(rec, state, found, home), wanted);
    }
    onFile?.();
  }
  for (const u of seen.values()) found.used.push(u);
  return found;
}
