#!/usr/bin/env node
import { mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { RecapSchema, formatCompactNumber, formatUsd, sanitizeHandle } from "@minocorp/recap-schema";
import { aggregateEvents, mergeRecaps } from "./aggregate.js";
import { parseAntigravity } from "./parsers/antigravity.js";
import { parseClaudeCode } from "./parsers/claude-code.js";
import { parseCodex } from "./parsers/codex.js";
import { parseCursor } from "./parsers/cursor.js";
import { parseExportArchive } from "./parsers/export-archive.js";
import { parseGeminiCli } from "./parsers/gemini-cli.js";
import { collectGitStats } from "./parsers/git.js";
import { parseOpenCode } from "./parsers/opencode.js";

export const CLI_VERSION = "0.2.0";

function parseArgs(argv: string[]) {
  const positional: string[] = [];
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === "-v" || arg === "--version") {
      flags.version = true;
    } else if (arg === "-h" || arg === "--help") {
      flags.help = true;
    } else if (arg.startsWith("--")) {
      const eqIdx = arg.indexOf("=");
      if (eqIdx > -1) {
        flags[arg.slice(2, eqIdx)] = arg.slice(eqIdx + 1);
      } else {
        const next = argv[i + 1];
        if (next && !next.startsWith("--")) {
          flags[arg.slice(2)] = next;
          i += 1;
        } else {
          flags[arg.slice(2)] = true;
        }
      }
    } else {
      positional.push(arg);
    }
  }
  return { positional, flags };
}

function printHelp() {
  console.log(`Recap CLI v${CLI_VERSION} — Collect local AI usage logs and publish your Recap

Usage:
  recap collect [options]
    --year <YYYY>         Target year (default: current year)
    --out <dir>           Output directory (default: /tmp/recap)
    --handle <name>       Display handle (default: OS username)
    --locale <ko|en>      Default locale (default: ko)
    --export <path>       Optional ChatGPT / Claude.ai conversations.json path
    --git <dir1,dir2>     Optional workspace roots for git commit summary
    --no-prompts          Omit redacted prompt snippets from digest.md

  recap merge <file1> <file2> [...] --out <merged.json>
    Combine drafts collected across multiple machines

  recap validate <file>
    Validate a recap.json file against Recap Schema 1.0

  recap publish <file> [--endpoint <url>] [--id <id> --token <manageToken>]
    Upload recap.json (or update an existing recap when --id and --token are set)

  recap delete <id> --token <manageToken> [--endpoint <url>]
    Permanently delete a published recap

  recap --version
`);
}

function resolveEndpoint(flags: Record<string, string | boolean>): string {
  const raw = String(flags.endpoint ?? process.env.RECAP_API_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(`Invalid endpoint URL: ${raw}`);
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported endpoint protocol: ${parsed.protocol}`);
  }
  return parsed.toString().replace(/\/+$/, "");
}

async function runCollect(flags: Record<string, string | boolean>) {
  const year = Number(flags.year ?? new Date().getFullYear());
  if (!Number.isInteger(year) || year < 2020 || year > 2100) {
    throw new Error(`Invalid --year value: ${String(flags.year)}`);
  }
  const outDir = path.resolve(String(flags.out ?? "/tmp/recap"));
  const handle = sanitizeHandle(String(flags.handle ?? os.userInfo().username ?? "me"));
  const locale = flags.locale === "en" ? "en" : "ko";
  const exportPath = typeof flags.export === "string" ? path.resolve(flags.export) : undefined;
  const includePromptSamples = !flags["no-prompts"];
  const gitRoots =
    typeof flags.git === "string"
      ? flags.git
          .split(",")
          .map((d) => path.resolve(d.trim()))
          .filter(Boolean)
      : [];

  const homeDir = os.homedir();
  const parserOpts = { year, homeDir, exportPath };

  const [claude, codex, gemini, antigravity, opencode, cursor, exported, git] = await Promise.all([
    parseClaudeCode(parserOpts),
    parseCodex(parserOpts),
    parseGeminiCli(parserOpts),
    parseAntigravity(parserOpts),
    parseOpenCode(parserOpts),
    parseCursor(parserOpts),
    parseExportArchive(parserOpts),
    collectGitStats(gitRoots, year),
  ]);

  const events = [...claude, ...codex, ...gemini, ...antigravity, ...opencode, ...cursor, ...exported];
  const { recap, digestMarkdown } = aggregateEvents({
    events,
    year,
    handle,
    locale,
    git,
    includePromptSamples,
  });

  await mkdir(outDir, { recursive: true });
  const draftPath = path.join(outDir, "recap-draft.json");
  const digestPath = path.join(outDir, "digest.md");

  await Promise.all([
    writeFile(draftPath, `${JSON.stringify(recap, null, 2)}\n`, "utf8"),
    writeFile(digestPath, digestMarkdown, "utf8"),
  ]);

  console.log(
    JSON.stringify(
      {
        cliVersion: CLI_VERSION,
        year,
        draftPath,
        digestPath,
        eventsParsed: events.length,
        sources: recap.sources,
        totalTokens: recap.tokens.total,
        totalTokensCompact: formatCompactNumber(recap.tokens.total),
        estimatedApiCost: formatUsd(recap.tokens.estimatedApiCostUsd),
        activeDays: recap.activity.activeDays,
        sessions: recap.activity.totalSessions,
      },
      null,
      2,
    ),
  );
}

async function runMerge(files: string[], flags: Record<string, string | boolean>) {
  if (files.length < 2) {
    console.error("Error: provide at least 2 recap JSON files to merge.");
    process.exit(1);
  }
  const parsedList = [];
  for (const f of files) {
    const raw = JSON.parse(await readFile(path.resolve(f), "utf8"));
    const parsed = RecapSchema.safeParse(raw);
    if (!parsed.success) {
      console.error(`Invalid recap JSON (${f}):`, parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
      process.exit(1);
    }
    parsedList.push(parsed.data);
  }

  const merged = mergeRecaps(parsedList, {
    handle: typeof flags.handle === "string" ? flags.handle : undefined,
    locale: flags.locale === "en" ? "en" : flags.locale === "ko" ? "ko" : undefined,
  });

  const outPath = path.resolve(String(flags.out ?? "/tmp/recap/recap-merged.json"));
  await mkdir(path.dirname(outPath), { recursive: true });
  await writeFile(outPath, `${JSON.stringify(merged, null, 2)}\n`, "utf8");

  console.log(
    JSON.stringify(
      {
        mergedFiles: files.length,
        outPath,
        totalTokensCompact: formatCompactNumber(merged.tokens.total),
        activeDays: merged.activity.activeDays,
        sources: merged.sources,
      },
      null,
      2,
    ),
  );
}

async function runValidate(filePath: string | undefined) {
  if (!filePath) {
    console.error("Error: missing file path. Usage: recap validate <recap.json>");
    process.exit(1);
  }
  const raw = JSON.parse(await readFile(path.resolve(filePath), "utf8"));
  const parsed = RecapSchema.safeParse(raw);
  if (!parsed.success) {
    console.error("Schema validation failed:");
    for (const issue of parsed.error.issues) {
      console.error(`  - ${issue.path.join(".") || "(root)"}: ${issue.message}`);
    }
    process.exit(1);
  }
  console.log(
    JSON.stringify(
      {
        valid: true,
        handle: parsed.data.profile.handle,
        year: parsed.data.year,
        totalTokens: formatCompactNumber(parsed.data.tokens.total),
        activeDays: parsed.data.activity.activeDays,
      },
      null,
      2,
    ),
  );
}

async function runPublish(filePath: string | undefined, flags: Record<string, string | boolean>) {
  if (!filePath) {
    console.error("Error: missing file path. Usage: recap publish <recap.json> [--endpoint <url>]");
    process.exit(1);
  }
  const raw = JSON.parse(await readFile(path.resolve(filePath), "utf8"));
  const parsed = RecapSchema.safeParse(raw);
  if (!parsed.success) {
    console.error("Schema validation failed before publish:");
    for (const issue of parsed.error.issues) {
      console.error(`  - ${issue.path.join(".") || "(root)"}: ${issue.message}`);
    }
    process.exit(1);
  }

  const base = resolveEndpoint(flags);
  const existingId = typeof flags.id === "string" ? flags.id : undefined;
  const token = typeof flags.token === "string" ? flags.token : undefined;

  if (existingId && !token) {
    console.error("Error: --token is required when updating an existing --id.");
    process.exit(1);
  }

  const url = existingId ? `${base}/api/recaps/${encodeURIComponent(existingId)}` : `${base}/api/recaps`;
  const method = existingId ? "PUT" : "POST";
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(url, {
    method,
    headers,
    body: JSON.stringify(parsed.data),
    signal: AbortSignal.timeout(20_000),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error(`Publish failed (${res.status}): ${errText}`);
    process.exit(1);
  }

  const body = (await res.json()) as Record<string, unknown>;
  console.log(JSON.stringify(body, null, 2));
}

async function runDelete(id: string | undefined, flags: Record<string, string | boolean>) {
  const token = typeof flags.token === "string" ? flags.token : undefined;
  if (!id || !token) {
    console.error("Error: Usage: recap delete <id> --token <manageToken> [--endpoint <url>]");
    process.exit(1);
  }
  const base = resolveEndpoint(flags);
  const res = await fetch(`${base}/api/recaps/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const errText = await res.text();
    console.error(`Delete failed (${res.status}): ${errText}`);
    process.exit(1);
  }
  console.log(JSON.stringify(await res.json(), null, 2));
}

async function main() {
  const { positional, flags } = parseArgs(process.argv.slice(2));
  if (flags.version) {
    console.log(CLI_VERSION);
    return;
  }

  const cmd = positional[0];
  if (!cmd || cmd === "help" || flags.help) {
    printHelp();
    return;
  }

  if (cmd === "collect") {
    await runCollect(flags);
  } else if (cmd === "merge") {
    await runMerge(positional.slice(1), flags);
  } else if (cmd === "validate") {
    await runValidate(positional[1]);
  } else if (cmd === "publish") {
    await runPublish(positional[1], flags);
  } else if (cmd === "delete") {
    await runDelete(positional[1], flags);
  } else {
    console.error(`Unknown command: ${cmd}`);
    printHelp();
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
