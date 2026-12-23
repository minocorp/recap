import path from "node:path";
import type { NormalizedEvent, ParserOptions } from "../types.js";
import { parseTimestamp, splitEnvPaths, streamJsonLines, toNumber, walkFiles } from "./fs-utils.js";

export async function parseAntigravity(opts: ParserOptions): Promise<NormalizedEvent[]> {
  const roots = splitEnvPaths(process.env.ANTIGRAVITY_DATA_DIR, [
    path.join(opts.homeDir, ".gemini", "antigravity", "brain"),
    path.join(opts.homeDir, ".gemini", "antigravity-cli", "brain"),
  ]);

  const files = await walkFiles(roots, (f) => path.basename(f) === "transcript.jsonl", 6);
  const events: NormalizedEvent[] = [];

  for (const file of files) {
    // Path shape: .../brain/<conversation-id>/.system_generated/logs/transcript.jsonl
    const parts = file.split(path.sep);
    const brainIdx = parts.lastIndexOf("brain");
    const sessionId = brainIdx >= 0 && parts[brainIdx + 1] ? parts[brainIdx + 1]! : path.basename(path.dirname(file));

    await streamJsonLines(file, (rec) => {
      const ts = parseTimestamp(rec.created_at ?? rec.timestamp);
      if (!ts || ts.getFullYear() !== opts.year) return;

      const type = typeof rec.type === "string" ? rec.type : "";
      if (type === "USER_INPUT") {
        const raw = typeof rec.content === "string" ? rec.content : "";
        // The app wraps what was typed and adds its own notes after it.
        const content = (/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/.exec(raw)?.[1] ?? raw).trim();
        if (content.trim()) {
          events.push({
            timestamp: ts,
            agent: "Antigravity",
            model: "gemini-4-neon",
            provider: "Google",
            sessionId,
            inputTokens: 0,
            outputTokens: 0,
            cacheReadTokens: 0,
            cacheWriteTokens: 0,
            isUserPrompt: true,
            text: content,
          });
        }
        return;
      }

      const usage = (rec.usage && typeof rec.usage === "object" ? rec.usage : rec) as Record<string, unknown>;
      const inputTokens = toNumber(usage.input_tokens ?? usage.inputTokens);
      const outputTokens = toNumber(usage.output_tokens ?? usage.outputTokens);
      const cacheReadTokens = toNumber(usage.cache_read_tokens ?? usage.cacheReadTokens);
      const cacheWriteTokens = toNumber(usage.cache_write_tokens ?? usage.cacheWriteTokens);

      if (inputTokens + outputTokens + cacheReadTokens + cacheWriteTokens <= 0) return;

      const model =
        typeof rec.model === "string" && rec.model
          ? rec.model
          : typeof usage.model === "string" && usage.model
            ? usage.model
            : "gemini-4-neon";

      events.push({
        timestamp: ts,
        agent: "Antigravity",
        model,
        provider: "Google",
        sessionId,
        inputTokens,
        outputTokens,
        cacheReadTokens,
        cacheWriteTokens,
      });
    });
  }

  return events;
}
