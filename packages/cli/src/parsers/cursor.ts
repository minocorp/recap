import path from "node:path";
import type { NormalizedEvent, ParserOptions } from "../types.js";
import { redactText, sanitizeProjectName } from "../redact.js";
import { parseTimestamp, splitEnvPaths, streamJsonLines, toNumber, walkFiles } from "./fs-utils.js";

/**
 * Zero-dependency parser for Cursor agent transcript JSONL logs
 * (~/.cursor/projects/<project>/agent-transcripts/*.jsonl).
 * Uses exact token usage when recorded; otherwise falls back to conservative char estimation.
 */
export async function parseCursor(opts: ParserOptions): Promise<NormalizedEvent[]> {
  const roots = splitEnvPaths(process.env.CURSOR_DATA_DIR, [
    path.join(opts.homeDir, ".cursor", "projects"),
  ]);

  const files = await walkFiles(
    roots,
    (f) => f.includes(`${path.sep}agent-transcripts${path.sep}`) && f.endsWith(".jsonl"),
    6,
  );
  const events: NormalizedEvent[] = [];

  for (const file of files) {
    const sessionId = path.basename(file, ".jsonl");
    const parts = file.split(path.sep);
    const projIdx = parts.lastIndexOf("projects");
    const projectHint = projIdx >= 0 && parts[projIdx + 1] ? sanitizeProjectName(parts[projIdx + 1]) : undefined;

    await streamJsonLines(file, (rec) => {
      const ts = parseTimestamp(rec.timestamp ?? rec.createdAt ?? rec.created_at);
      if (!ts || ts.getFullYear() !== opts.year) return;

      const role = typeof rec.role === "string" ? rec.role : typeof rec.type === "string" ? rec.type : "";
      const usage = (rec.usage && typeof rec.usage === "object" ? rec.usage : null) as Record<string, unknown> | null;
      const model = typeof rec.model === "string" && rec.model ? rec.model : "claude-sonnet";

      if (usage) {
        const input = toNumber(usage.input_tokens ?? usage.inputTokens ?? usage.prompt_tokens);
        const output = toNumber(usage.output_tokens ?? usage.outputTokens ?? usage.completion_tokens);
        const cacheRead = toNumber(usage.cache_read_input_tokens ?? usage.cacheReadTokens);
        const cacheWrite = toNumber(usage.cache_creation_input_tokens ?? usage.cacheWriteTokens);
        if (input + output + cacheRead + cacheWrite > 0) {
          events.push({
            timestamp: ts,
            agent: "Cursor",
            model,
            sessionId,
            projectHint,
            inputTokens: input,
            outputTokens: output,
            cacheReadTokens: cacheRead,
            cacheWriteTokens: cacheWrite,
          });
        }
        return;
      }

      const text = typeof rec.text === "string" ? rec.text : typeof rec.content === "string" ? rec.content : "";
      if (!text.trim()) return;
      const estTokens = Math.max(1, Math.round(text.length / 4));
      const isUser = role === "user" || role === "human";

      events.push({
        timestamp: ts,
        agent: "Cursor",
        model,
        sessionId,
        projectHint,
        inputTokens: isUser ? estTokens : 0,
        outputTokens: !isUser ? estTokens : 0,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        isUserPrompt: isUser,
        promptSnippet: isUser ? redactText(text, 120) : undefined,
        isEstimated: true,
      });
    });
  }

  return events;
}
