#!/usr/bin/env node
import { mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { RecapSchema, formatCompactNumber, formatUsd } from "@minocorp/recap-schema";
import { aggregateEvents } from "./aggregate.js";
import { parseAntigravity } from "./parsers/antigravity.js";
import { parseClaudeCode } from "./parsers/claude-code.js";
import { parseCodex } from "./parsers/codex.js";
import { parseExportArchive } from "./parsers/export-archive.js";
import { parseGeminiCli } from "./parsers/gemini-cli.js";
import { collectGitStats } from "./parsers/git.js";
import { parseOpenCode } from "./parsers/opencode.js";

function parseArgs(argv: string[]) {
  const positional: string[] = [];
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg.startsWith("--")) {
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
  console.log(`Recap CLI — Collect local AI usage logs and publish your Recap

Usage:
  recap collect [options]
    --year <YYYY>         Target year (default: current year)
    --out <dir>           Output directory (default: /tmp/recap)
    --handle <name>       Display handle (default: OS username)
    --locale <ko|en>      Default locale (default: ko)
    --export <path>       Optional ChatGPT / Claude.ai conversations.json path
    --git <dir1,dir2>     Optional workspace roots for git commit summary

  recap validate <file>   Validate a recap.json file against the Recap 1.0 schema

  recap publish <file> [--endpoint <url>]
    Validate and upload recap.json to a Recap server (default: RECAP_API_URL or http://localhost:3000)
`);
}

async function runCollect(flags: Record<string, string | boolean>) {
  const year = Number(flags.year ?? new Date().getFullYear());
  const outDir = path.resolve(String(flags.out ?? "/tmp/recap"));
  const handle = String(flags.handle ?? os.userInfo().username ?? "me").replace(/^@/, "");
  const locale = flags.locale === "en" ? "en" : "ko";
  const exportPath = typeof flags.export === "string" ? path.resolve(flags.export) : undefined;
  const gitRoots =
    typeof flags.git === "string"
      ? flags.git
          .split(",")
          .map((d) => path.resolve(d.trim()))
          .filter(Boolean)
      : [];

  const homeDir = os.homedir();
  const parserOpts = { year, homeDir, exportPath };

  const [claude, codex, gemini, antigravity, opencode, exported, git] = await Promise.all([
    parseClaudeCode(parserOpts),
    parseCodex(parserOpts),
    parseGeminiCli(parserOpts),
    parseAntigravity(parserOpts),
    parseOpenCode(parserOpts),
    parseExportArchive(parserOpts),
    collectGitStats(gitRoots, year),
  ]);

  const events = [...claude, ...codex, ...gemini, ...antigravity, ...opencode, ...exported];
  const { recap, digestMarkdown } = aggregateEvents({ events, year, handle, locale, git });

  await mkdir(outDir, { recursive: true });
  const draftPath = path.join(outDir, "recap-draft.json");
  const digestPath = path.join(outDir, "digest.md");

  await Promise.all([
    writeFile(draftPath, `${JSON.stringify(recap, null, 2)}\n`, "utf8"),
    writeFile(digestPath, digestMarkdown, "utf8"),
  ]);

  const summary = {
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
  };

  console.log(JSON.stringify(summary, null, 2));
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

  const base = String(flags.endpoint ?? process.env.RECAP_API_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  const res = await fetch(`${base}/api/recaps`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(parsed.data),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error(`Publish failed (${res.status}): ${errText}`);
    process.exit(1);
  }

  const body = (await res.json()) as { id: string; url: string; manageToken: string };
  console.log(JSON.stringify(body, null, 2));
}

async function main() {
  const { positional, flags } = parseArgs(process.argv.slice(2));
  const cmd = positional[0];

  if (!cmd || cmd === "help" || flags.help) {
    printHelp();
    return;
  }

  if (cmd === "collect") {
    await runCollect(flags);
  } else if (cmd === "validate") {
    await runValidate(positional[1]);
  } else if (cmd === "publish") {
    await runPublish(positional[1], flags);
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
