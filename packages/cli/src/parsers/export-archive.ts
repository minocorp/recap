import { readFile } from "node:fs/promises";
import path from "node:path";
import type { NormalizedEvent, ParserOptions } from "../types.js";
import { redactText } from "../redact.js";
import { parseTimestamp, walkFiles } from "./fs-utils.js";

/**
 * Supports ChatGPT and Claude.ai data export `conversations.json` files
 * (passed explicitly via `--export <path>`).
 * Estimates token count conservatively from character length (~4 chars/token)
 * when raw token counts are absent in web exports.
 */
export async function parseExportArchive(opts: ParserOptions): Promise<NormalizedEvent[]> {
  if (!opts.exportPath) return [];
  const files = await walkFiles([opts.exportPath], (f) => path.basename(f) === "conversations.json" || f.endsWith(".json"), 3);
  const events: NormalizedEvent[] = [];

  for (const file of files) {
    let raw: unknown;
    try {
      raw = JSON.parse(await readFile(file, "utf8"));
    } catch {
      continue;
    }
    if (!Array.isArray(raw)) continue;

    for (const convo of raw) {
      if (!convo || typeof convo !== "object") continue;
      const c = convo as Record<string, unknown>;
      const sessionId = typeof c.id === "string" ? c.id : typeof c.uuid === "string" ? c.uuid : `export-${events.length}`;

      // ChatGPT export shape: c.mapping = { nodeId: { message: { author, content, create_time, metadata } } }
      if (c.mapping && typeof c.mapping === "object") {
        for (const node of Object.values(c.mapping as Record<string, unknown>)) {
          if (!node || typeof node !== "object") continue;
          const msg = (node as Record<string, unknown>).message as Record<string, unknown> | undefined;
          if (!msg) continue;
          const ts = parseTimestamp(msg.create_time);
          if (!ts || ts.getFullYear() !== opts.year) continue;

          const author = (msg.author as Record<string, unknown> | undefined)?.role;
          const content = msg.content as Record<string, unknown> | undefined;
          const parts = Array.isArray(content?.parts) ? content.parts : [];
          const text = parts.filter((p): p is string => typeof p === "string").join("\n");
          if (!text.trim()) continue;

          const estTokens = Math.max(1, Math.round(text.length / 4));
          const meta = msg.metadata as Record<string, unknown> | undefined;
          const model = typeof meta?.model_slug === "string" ? meta.model_slug : "gpt-6.2-sol";

          events.push({
            timestamp: ts,
            agent: "ChatGPT",
            model,
            provider: "OpenAI",
            sessionId,
            inputTokens: author === "user" ? estTokens : 0,
            outputTokens: author === "assistant" ? estTokens : 0,
            cacheReadTokens: 0,
            cacheWriteTokens: 0,
            isUserPrompt: author === "user",
            promptSnippet: author === "user" ? redactText(text, 120) : undefined,
            isEstimated: true,
          });
        }
      }

      // Claude.ai export shape: c.chat_messages = [{ sender, text, created_at }]
      if (Array.isArray(c.chat_messages)) {
        for (const msg of c.chat_messages) {
          if (!msg || typeof msg !== "object") continue;
          const m = msg as Record<string, unknown>;
          const ts = parseTimestamp(m.created_at);
          if (!ts || ts.getFullYear() !== opts.year) continue;
          const text = typeof m.text === "string" ? m.text : "";
          if (!text.trim()) continue;
          const estTokens = Math.max(1, Math.round(text.length / 4));
          const isHuman = m.sender === "human";

          events.push({
            timestamp: ts,
            agent: "Claude Web",
            model: "Claude",
            provider: "Anthropic",
            sessionId,
            inputTokens: isHuman ? estTokens : 0,
            outputTokens: !isHuman ? estTokens : 0,
            cacheReadTokens: 0,
            cacheWriteTokens: 0,
            isUserPrompt: isHuman,
            promptSnippet: isHuman ? redactText(text, 120) : undefined,
            isEstimated: true,
          });
        }
      }
    }
  }

  return events;
}
