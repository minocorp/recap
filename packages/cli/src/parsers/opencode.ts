import { readFile } from "node:fs/promises";
import path from "node:path";
import type { NormalizedEvent, ParserOptions } from "../types.js";
import { parseTimestamp, splitEnvPaths, toNumber, walkFiles } from "./fs-utils.js";

export async function parseOpenCode(opts: ParserOptions): Promise<NormalizedEvent[]> {
  const xdg = process.env.XDG_DATA_HOME || path.join(opts.homeDir, ".local", "share");
  const roots = splitEnvPaths(process.env.OPENCODE_DATA_DIR, [path.join(xdg, "opencode", "storage")]);
  const files = await walkFiles(roots, (f) => f.endsWith(".json"), 6);
  const events: NormalizedEvent[] = [];

  for (const file of files) {
    try {
      const rec = JSON.parse(await readFile(file, "utf8")) as Record<string, unknown>;
      const tokens = (rec.tokens && typeof rec.tokens === "object" ? rec.tokens : null) as Record<string, unknown> | null;
      if (!tokens) continue;

      const timeObj = (rec.time && typeof rec.time === "object" ? rec.time : null) as Record<string, unknown> | null;
      const ts = parseTimestamp(timeObj?.created ?? rec.createdAt ?? rec.timestamp);
      if (!ts || ts.getFullYear() !== opts.year) continue;

      const input = toNumber(tokens.input);
      const output = toNumber(tokens.output) + toNumber(tokens.reasoning);
      const cacheObj = (tokens.cache && typeof tokens.cache === "object" ? tokens.cache : null) as Record<string, unknown> | null;
      const cacheRead = toNumber(cacheObj?.read);
      const cacheWrite = toNumber(cacheObj?.write);
      if (input + output + cacheRead + cacheWrite <= 0) continue;

      events.push({
        timestamp: ts,
        agent: "OpenCode",
        model: typeof rec.modelID === "string" ? rec.modelID : typeof rec.model === "string" ? rec.model : "Unknown",
        provider: typeof rec.providerID === "string" ? rec.providerID : undefined,
        sessionId: typeof rec.sessionID === "string" ? rec.sessionID : path.basename(file, ".json"),
        inputTokens: input,
        outputTokens: output,
        cacheReadTokens: cacheRead,
        cacheWriteTokens: cacheWrite,
      });
    } catch {
      // Skip non-message JSON files
    }
  }

  return events;
}
