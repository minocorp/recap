import { readFile } from "node:fs/promises";
import path from "node:path";
import type { NormalizedEvent, ParserOptions } from "../types.js";
import { redactText } from "../redact.js";
import { parseTimestamp, splitEnvPaths, streamJsonLines, toNumber, walkFiles } from "./fs-utils.js";

export async function parseGeminiCli(opts: ParserOptions): Promise<NormalizedEvent[]> {
  const roots = splitEnvPaths(process.env.GEMINI_DATA_DIR, [path.join(opts.homeDir, ".gemini", "tmp")]);
  const files = await walkFiles(
    roots,
    (f) => f.includes(`${path.sep}chats${path.sep}`) && (f.endsWith(".json") || f.endsWith(".jsonl")),
  );
  const events: NormalizedEvent[] = [];

  for (const file of files) {
    const sessionId = path.basename(file, path.extname(file));
    if (file.endsWith(".jsonl")) {
      await streamJsonLines(file, (rec) => {
        collectGeminiMessage(rec, sessionId, opts.year, events);
      });
      continue;
    }

    try {
      const raw = JSON.parse(await readFile(file, "utf8")) as Record<string, unknown>;
      const messages = Array.isArray(raw.messages) ? raw.messages : [];
      for (const m of messages) {
        if (m && typeof m === "object") {
          collectGeminiMessage(m as Record<string, unknown>, sessionId, opts.year, events);
        }
      }
    } catch {
      // Skip unreadable JSON
    }
  }

  return events;
}

function collectGeminiMessage(
  msg: Record<string, unknown>,
  sessionId: string,
  year: number,
  events: NormalizedEvent[],
) {
  const ts = parseTimestamp(msg.timestamp ?? msg.createdAt);
  if (!ts || ts.getFullYear() !== year) return;

  const type = typeof msg.type === "string" ? msg.type : typeof msg.role === "string" ? msg.role : "";
  if (type === "user") {
    const text = typeof msg.content === "string" ? msg.content : "";
    if (text.trim()) {
      events.push({
        timestamp: ts,
        agent: "Gemini CLI",
        model: "Gemini",
        provider: "Google",
        sessionId,
        inputTokens: 0,
        outputTokens: 0,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        isUserPrompt: true,
        promptSnippet: redactText(text, 120),
      });
    }
    return;
  }

  const tokens = (msg.tokens && typeof msg.tokens === "object" ? msg.tokens : null) as Record<string, unknown> | null;
  if (!tokens) return;

  const input = toNumber(tokens.input);
  const output = toNumber(tokens.output) + toNumber(tokens.thoughts) + toNumber(tokens.tool);
  const cached = toNumber(tokens.cached);
  if (input + output + cached <= 0) return;

  events.push({
    timestamp: ts,
    agent: "Gemini CLI",
    model: typeof msg.model === "string" ? msg.model : "gemini-3.8-flash",
    provider: "Google",
    sessionId,
    inputTokens: Math.max(0, input - cached),
    outputTokens: output,
    cacheReadTokens: cached,
    cacheWriteTokens: 0,
  });
}
