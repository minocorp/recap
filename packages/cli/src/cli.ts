#!/usr/bin/env node
import os from "node:os";
import path from "node:path";
import { isMainThread, parentPort, workerData } from "node:worker_threads";
import { readYear } from "./record.js";
import { scan, type LogFile } from "./scan.js";

export const CLI_VERSION = "1.0.0";
const SITE = "https://recap.minocorp.io";

const ko = Intl.DateTimeFormat().resolvedOptions().locale.startsWith("ko") || /^ko/.test(process.env.LC_ALL ?? process.env.LANG ?? "");
const say = (korean: string, english: string) => console.log(ko ? korean : english);

function parseArgs(argv: string[]) {
  const positional: string[] = [];
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === "-v") flags.version = true;
    else if (arg === "-h") flags.help = true;
    else if (arg.startsWith("--")) {
      const at = arg.indexOf("=");
      const next = argv[i + 1];
      if (at > -1) flags[arg.slice(2, at)] = arg.slice(at + 1);
      else if (next && !next.startsWith("-") && !["no-open", "version", "help"].includes(arg.slice(2))) flags[arg.slice(2)] = argv[++i]!;
      else flags[arg.slice(2)] = true;
    } else positional.push(arg);
  }
  return { positional, flags };
}

const HELP = `Recap v${CLI_VERSION}: your year of talking to AI agents, shown on your own computer.

Usage:
  node recap.mjs                      Read your logs and open your year in a browser
    --year <YYYY>                     Year to show (default: the latest one in your logs)
    --export <path>                   Add a ChatGPT or Claude.ai conversations.json
    --no-open                         Print the address instead of opening a browser
    --port <n>                        Use a fixed port

  node recap.mjs count                Only save token counts, without opening anything

  node recap.mjs delete <id> --token <manageToken>
                                      Delete a recap published with an older version

Reads Claude Code, Codex, Cursor, Gemini CLI, Antigravity and OpenCode logs.
Your messages are never uploaded. Token counts are kept in ~/.recap as numbers only,
because Claude Code deletes its logs after 30 days.
`;

function siteOf(flags: Record<string, string | boolean>): string {
  const raw = String(flags.site ?? flags.endpoint ?? process.env.RECAP_SITE_URL ?? SITE);
  const url = URL.canParse(raw) ? new URL(raw) : null;
  if (!url || (url.protocol !== "https:" && url.protocol !== "http:")) throw new Error(`Not a web address: ${raw}`);
  return url.origin;
}

function whole(value: string | boolean | undefined, name: string, min: number, max: number): number | undefined {
  if (value === undefined) return undefined;
  const n = Number(value);
  if (typeof value !== "string" || !Number.isInteger(n) || n < min || n > max) throw new Error(`--${name} must be a whole number from ${min} to ${max}.`);
  return n;
}

async function read(flags: Record<string, string | boolean>) {
  const year = whole(flags.year, "year", 2020, 2100);
  if (flags.export === true) throw new Error("--export needs a path.");
  const live = process.stdout.isTTY;
  say("기록을 읽고 있어요.", "Reading your logs.");
  const record = await readYear({
    home: os.homedir(),
    year,
    exportPath: typeof flags.export === "string" ? path.resolve(flags.export) : undefined,
    keepIn: path.join(os.homedir(), ".recap"),
    onProgress: live ? (share) => process.stdout.write(`\r${Math.floor(share * 100)}% `) : undefined,
  });
  if (live) process.stdout.write("\r     \r");
  return record;
}

async function show(flags: Record<string, string | boolean>) {
  const site = siteOf(flags);
  const port = whole(flags.port, "port", 1, 65535);
  const record = await read(flags);
  if (!record.rows.length) {
    say(`${record.year}년 기록을 찾지 못했어요.`, `No messages found for ${record.year}.`);
    process.exitCode = 1;
    return;
  }
  const { openBrowser, serve } = await import("./serve.js");
  const { url } = await serve(record, { site, port });
  if (!flags["no-open"]) openBrowser(url);
  console.log(`\n  ${url}\n`);
  say("이 컴퓨터에서만 열려요. 다 봤으면 Ctrl+C로 닫으세요.", "It only opens on this computer. Press Ctrl+C when you are done.");
  say("Claude Code는 30일 지난 기록을 지워요. 한 달에 한 번 열어두면 토큰을 이어서 세요.", "Claude Code deletes logs after 30 days. Open this once a month to keep counting tokens.");
}

async function remove(id: string | undefined, flags: Record<string, string | boolean>) {
  if (!id || typeof flags.token !== "string") throw new Error("Usage: node recap.mjs delete <id> --token <manageToken>");
  const res = await fetch(`${siteOf(flags)}/api/recaps/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${flags.token}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Could not delete it (${res.status}): ${await res.text()}`);
  say("지웠어요.", "Deleted.");
}

async function main() {
  const { positional, flags } = parseArgs(process.argv.slice(2));
  const command = positional[0];
  if (flags.version) console.log(CLI_VERSION);
  else if (flags.help || command === "help") console.log(HELP);
  else if (!command) await show(flags);
  else if (command === "count") {
    const { year, tokens } = await read(flags);
    console.log(JSON.stringify({ year, tokens: tokens?.total ?? 0 }));
  } else if (command === "delete") await remove(positional[1], flags);
  else {
    console.error(HELP);
    process.exitCode = 1;
  }
}

if (isMainThread) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
} else {
  // Large logs are read by several copies of this file at once.
  const { recapScan, home } = workerData as { recapScan: LogFile[]; home: string };
  void scan(recapScan, home, () => parentPort?.postMessage("file")).then((found) => parentPort?.postMessage(found));
}
