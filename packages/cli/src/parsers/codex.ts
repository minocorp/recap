import path from "node:path";
import type { NormalizedEvent, ParserOptions } from "../types.js";
import { redactText, sanitizeProjectName } from "../redact.js";
import { parseTimestamp, splitEnvPaths, streamJsonLines, toNumber, walkFiles } from "./fs-utils.js";

export async function parseCodex(opts: ParserOptions): Promise<NormalizedEvent[]> {
  const roots = splitEnvPaths(process.env.CODEX_HOME, [path.join(opts.homeDir, ".codex")]).flatMap((base) => [
    path.join(base, "sessions"),
    path.join(base, "archived_sessions"),
  ]);

  const files = await walkFiles(roots, (f) => f.endsWith(".jsonl"));
  const events: NormalizedEvent[] = [];

  for (const file of files) {
    const sessionId = path.basename(file, ".jsonl");
    let currentModel = "gpt-5-codex";
    let currentProject: string | undefined;
    let lastCumulativeTotal = 0;

    await streamJsonLines(file, (rec) => {
      const ts = parseTimestamp(rec.timestamp ?? rec.created_at);
      const type = typeof rec.type === "string" ? rec.type : "";
      const payload = (rec.payload && typeof rec.payload === "object" ? rec.payload : rec) as Record<string, unknown>;

      if (type === "session_meta" || type === "turn_context") {
        if (typeof payload.model === "string" && payload.model) currentModel = payload.model;
        if (typeof payload.cwd === "string" && payload.cwd) currentProject = sanitizeProjectName(payload.cwd);
        return;
      }

      if (!ts || ts.getFullYear() !== opts.year) return;

      // Capture user prompts
      if (type === "response_item" && payload.role === "user") {
        const content = payload.content;
        let snippet: string | undefined;
        if (typeof content === "string") snippet = content;
        else if (Array.isArray(content)) {
          for (const part of content) {
            if (part && typeof part === "object" && typeof (part as Record<string, unknown>).text === "string") {
              snippet = (part as Record<string, unknown>).text as string;
              break;
            }
          }
        }
        if (snippet) {
          events.push({
            timestamp: ts,
            agent: "Codex CLI",
            model: currentModel,
            provider: "OpenAI",
            sessionId,
            projectHint: currentProject,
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

      // Token usage events (event_msg -> token_count)
      if (type === "event_msg" && payload.type === "token_count") {
        const info = (payload.info && typeof payload.info === "object" ? payload.info : null) as Record<string, unknown> | null;
        const lastUsage = (info?.last_token_usage && typeof info.last_token_usage === "object"
          ? info.last_token_usage
          : null) as Record<string, unknown> | null;
        const totalUsage = (info?.total_token_usage && typeof info.total_token_usage === "object"
          ? info.total_token_usage
          : null) as Record<string, unknown> | null;

        // Deduplicate repeated token_count snapshots with identical total_token_usage
        const cumTotal = totalUsage ? toNumber(totalUsage.total_tokens) : 0;
        if (totalUsage && cumTotal > 0 && cumTotal <= lastCumulativeTotal) {
          return;
        }

        if (lastUsage) {
          const input = toNumber(lastUsage.input_tokens);
          const cached = toNumber(lastUsage.cached_input_tokens ?? lastUsage.cache_read_input_tokens);
          const output = toNumber(lastUsage.output_tokens) + toNumber(lastUsage.reasoning_output_tokens);
          const uncachedInput = Math.max(0, input - cached);
          if (uncachedInput + cached + output > 0) {
            events.push({
              timestamp: ts,
              agent: "Codex CLI",
              model: currentModel,
              provider: "OpenAI",
              sessionId,
              projectHint: currentProject,
              inputTokens: uncachedInput,
              outputTokens: output,
              cacheReadTokens: cached,
              cacheWriteTokens: 0,
            });
          }
          if (cumTotal > lastCumulativeTotal) {
            lastCumulativeTotal = cumTotal;
          }
        } else if (totalUsage) {
          const delta = Math.max(0, cumTotal - lastCumulativeTotal);
          if (delta > 0) {
            lastCumulativeTotal = cumTotal;
            events.push({
              timestamp: ts,
              agent: "Codex CLI",
              model: currentModel,
              provider: "OpenAI",
              sessionId,
              projectHint: currentProject,
              inputTokens: Math.round(delta * 0.75),
              outputTokens: Math.round(delta * 0.25),
              cacheReadTokens: 0,
              cacheWriteTokens: 0,
            });
          }
        }
      }
    });
  }

  return events;
}
