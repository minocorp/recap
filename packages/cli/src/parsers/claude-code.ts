import path from "node:path";
import type { NormalizedEvent, ParserOptions } from "../types.js";
import { redactText, sanitizeProjectName } from "../redact.js";
import { parseTimestamp, splitEnvPaths, streamJsonLines, toNumber, walkFiles } from "./fs-utils.js";

function extractUserText(message: Record<string, unknown>): string | undefined {
  const content = message.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    for (const part of content) {
      if (typeof part === "string") return part;
      if (part && typeof part === "object" && (part as Record<string, unknown>).type === "text") {
        const txt = (part as Record<string, unknown>).text;
        if (typeof txt === "string" && txt.trim()) return txt;
      }
    }
  }
  return undefined;
}

export async function parseClaudeCode(opts: ParserOptions): Promise<NormalizedEvent[]> {
  const roots = splitEnvPaths(process.env.CLAUDE_CONFIG_DIR, [
    path.join(opts.homeDir, ".claude", "projects"),
    path.join(opts.homeDir, ".config", "claude", "projects"),
  ]).map((r) => (r.endsWith("projects") ? r : path.join(r, "projects")));

  const files = await walkFiles(roots, (f) => f.endsWith(".jsonl"));
  const events: NormalizedEvent[] = [];
  // Deduplicate repeated streamed assistant rows by message.id (keep max usage)
  const seenAssistant = new Map<string, NormalizedEvent>();

  for (const file of files) {
    const sessionId = path.basename(file, ".jsonl");
    const folderProject = sanitizeProjectName(path.basename(path.dirname(file)));

    await streamJsonLines(file, (rec) => {
      const ts = parseTimestamp(rec.timestamp ?? rec.createdAt);
      if (!ts || ts.getFullYear() !== opts.year) return;

      const projectHint = sanitizeProjectName(typeof rec.cwd === "string" ? rec.cwd : undefined) ?? folderProject;
      const type = typeof rec.type === "string" ? rec.type : "";
      const msg = (rec.message && typeof rec.message === "object" ? rec.message : null) as Record<string, unknown> | null;

      if (type === "user" && msg) {
        const snippet = extractUserText(msg);
        if (snippet) {
          events.push({
            timestamp: ts,
            agent: "Claude Code",
            model: "Claude",
            provider: "Anthropic",
            sessionId,
            projectHint,
            inputTokens: 0,
            outputTokens: 0,
            cacheReadTokens: 0,
            cacheWriteTokens: 0,
            isUserPrompt: true,
            promptSnippet: redactText(snippet, 120),
          });
        }
        return;
      }

      if ((type === "assistant" || msg?.role === "assistant") && msg) {
        const usage = (msg.usage && typeof msg.usage === "object" ? msg.usage : null) as Record<string, unknown> | null;
        if (!usage) return;

        const inputTokens = toNumber(usage.input_tokens);
        const outputTokens = toNumber(usage.output_tokens);
        const cacheReadTokens = toNumber(usage.cache_read_input_tokens);
        const cacheWriteTokens = toNumber(usage.cache_creation_input_tokens);
        if (inputTokens + outputTokens + cacheReadTokens + cacheWriteTokens <= 0) return;

        const model = typeof msg.model === "string" ? msg.model : "claude-sonnet";
        const msgId = typeof msg.id === "string" ? `${sessionId}:${msg.id}` : undefined;

        const ev: NormalizedEvent = {
          timestamp: ts,
          agent: "Claude Code",
          model,
          provider: "Anthropic",
          sessionId,
          projectHint,
          inputTokens,
          outputTokens,
          cacheReadTokens,
          cacheWriteTokens,
        };

        if (msgId) {
          const prev = seenAssistant.get(msgId);
          const prevTotal = prev ? prev.inputTokens + prev.outputTokens + prev.cacheReadTokens + prev.cacheWriteTokens : -1;
          const curTotal = inputTokens + outputTokens + cacheReadTokens + cacheWriteTokens;
          if (curTotal >= prevTotal) {
            seenAssistant.set(msgId, ev);
          }
        } else {
          events.push(ev);
        }
      }
    });
  }

  for (const ev of seenAssistant.values()) {
    events.push(ev);
  }
  return events;
}
