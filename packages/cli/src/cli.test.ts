import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { RecapSchema } from "@minocorp/recap-schema";
import { afterEach, describe, expect, it } from "vitest";
import { aggregateEvents, mergeRecaps } from "./aggregate.js";
import { parseClaudeCode } from "./parsers/claude-code.js";
import { parseCodex } from "./parsers/codex.js";
import { parseCursor } from "./parsers/cursor.js";
import { parseExportArchive } from "./parsers/export-archive.js";
import { resolveModelPricing } from "./pricing.js";
import { redactText, sanitizeProjectName } from "./redact.js";

const tempDirs: string[] = [];

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true });
  }
});

describe("@minocorp/recap CLI", () => {
  it("redacts API keys, DB URIs, private keys, emails, IPs, and home paths", () => {
    const clean = redactText(
      "Check /Users/alice/work with sk-ant-1234567890abcdef1234, postgres://admin:pass@10.0.0.5:5432/db, xoxb-1234567890-abcdef123456, and alice@example.com",
      400,
    );
    expect(clean).not.toContain("alice");
    expect(clean).not.toContain("sk-ant");
    expect(clean).not.toContain("pass");
    expect(clean).not.toContain("10.0.0.5");
    expect(clean).not.toContain("xoxb-");
    expect(clean).toContain("[REDACTED_KEY]");
    expect(clean).toContain("[REDACTED_CONN_URI]");
    expect(clean).toContain("[REDACTED_TOKEN]");
    expect(clean).toContain("[REDACTED_EMAIL]");
    expect(clean).toContain("~/work");
  });

  it("preserves hyphenated project names from Claude Code folder paths", () => {
    expect(sanitizeProjectName("/Users/mino/workspace/minocorp/repy-fit")).toBe("repy-fit");
    expect(sanitizeProjectName("-Users-mino-workspace-repy-fit")).toBe("repy-fit");
    expect(sanitizeProjectName("-Users-mino-workspace-minocorp-repy-fit")).toBe("minocorp-repy-fit");
  });

  it("deduplicates Claude Code message.id AND duplicate Codex total_token_usage snapshots", async () => {
    const tmp = await mkdtemp(path.join(os.tmpdir(), "recap-test-"));
    tempDirs.push(tmp);

    const projDir = path.join(tmp, ".claude", "projects", "-Users-alice-workspace-app");
    await mkdir(projDir, { recursive: true });
    const lines = [
      JSON.stringify({
        type: "user",
        timestamp: "2026-06-15T14:00:00Z",
        cwd: "/Users/alice/workspace/app",
        message: { role: "user", content: "Refactor the billing pipeline tests" },
      }),
      JSON.stringify({
        type: "assistant",
        timestamp: "2026-06-15T14:00:05Z",
        cwd: "/Users/alice/workspace/app",
        message: {
          id: "msg_1",
          role: "assistant",
          model: "claude-opus-4-6",
          usage: { input_tokens: 1000, output_tokens: 100, cache_read_input_tokens: 5000, cache_creation_input_tokens: 200 },
        },
      }),
      JSON.stringify({
        type: "assistant",
        timestamp: "2026-06-15T14:00:10Z",
        cwd: "/Users/alice/workspace/app",
        message: {
          id: "msg_1",
          role: "assistant",
          model: "claude-opus-4-6",
          usage: { input_tokens: 1000, output_tokens: 450, cache_read_input_tokens: 5000, cache_creation_input_tokens: 200 },
        },
      }),
    ];
    await writeFile(path.join(projDir, "sess-1.jsonl"), `${lines.join("\n")}\n`, "utf8");

    const codexDir = path.join(tmp, ".codex", "sessions", "2026", "09", "10");
    await mkdir(codexDir, { recursive: true });
    const codexLines = [
      JSON.stringify({ type: "session_meta", payload: { model: "gpt-5.3-codex", cwd: "/Users/alice/workspace/cli" } }),
      JSON.stringify({
        type: "event_msg",
        timestamp: "2026-09-10T22:15:00Z",
        payload: {
          type: "token_count",
          info: {
            last_token_usage: { input_tokens: 4000, cached_input_tokens: 2500, output_tokens: 600 },
            total_token_usage: { total_tokens: 4600 },
          },
        },
      }),
      // Duplicate snapshot with identical total_token_usage — must NOT be double counted!
      JSON.stringify({
        type: "event_msg",
        timestamp: "2026-09-10T22:15:01Z",
        payload: {
          type: "token_count",
          info: {
            last_token_usage: { input_tokens: 4000, cached_input_tokens: 2500, output_tokens: 600 },
            total_token_usage: { total_tokens: 4600 },
          },
        },
      }),
    ];
    await writeFile(path.join(codexDir, "rollout-1.jsonl"), `${codexLines.join("\n")}\n`, "utf8");

    const claudeEvents = await parseClaudeCode({ year: 2026, homeDir: tmp });
    const codexEvents = await parseCodex({ year: 2026, homeDir: tmp });

    const { recap, digestMarkdown } = aggregateEvents({
      events: [...claudeEvents, ...codexEvents],
      year: 2026,
      handle: "alice",
      locale: "ko",
    });

    const parsed = RecapSchema.safeParse(recap);
    expect(parsed.success).toBe(true);
    // Claude: 6650 + Codex: 4600 (not 9200!) = 11250
    expect(recap.tokens.total).toBe(11250);
    expect(recap.breakdown.agents.length).toBe(2);
    expect(recap.activity.activeDays).toBe(2);
    expect(recap.dataQuality?.exactSources).toEqual(expect.arrayContaining(["Claude Code", "Codex CLI"]));
    expect(digestMarkdown).toContain("Claude Code");
    expect(digestMarkdown).toContain("Codex CLI");
  });

  it("parses Cursor transcripts and tracks estimated export sources cleanly", async () => {
    const tmp = await mkdtemp(path.join(os.tmpdir(), "recap-cursor-"));
    tempDirs.push(tmp);

    const cursorDir = path.join(tmp, ".cursor", "projects", "my-web-app", "agent-transcripts");
    await mkdir(cursorDir, { recursive: true });
    await writeFile(
      path.join(cursorDir, "t1.jsonl"),
      `${JSON.stringify({
        timestamp: "2026-05-01T10:00:00Z",
        model: "claude-sonnet-4-6",
        usage: { input_tokens: 2000, output_tokens: 500 },
      })}\n`,
      "utf8",
    );

    const exportFile = path.join(tmp, "conversations.json");
    await writeFile(
      exportFile,
      JSON.stringify([
        {
          id: "c1",
          chat_messages: [
            { sender: "human", text: "Help me design a fast cache layer", created_at: "2026-05-02T11:00:00Z" },
            { sender: "assistant", text: "Sure, here is a clean approach using LRU caching.", created_at: "2026-05-02T11:01:00Z" },
          ],
        },
      ]),
      "utf8",
    );

    const cursorEvents = await parseCursor({ year: 2026, homeDir: tmp });
    const exportEvents = await parseExportArchive({ year: 2026, homeDir: tmp, exportPath: exportFile });
    const { recap } = aggregateEvents({
      events: [...cursorEvents, ...exportEvents],
      year: 2026,
      handle: "dev",
      locale: "en",
    });

    expect(recap.sources).toEqual(expect.arrayContaining(["Cursor", "Claude Web"]));
    expect(recap.dataQuality?.exactSources).toContain("Cursor");
    expect(recap.dataQuality?.estimatedSources).toContain("Claude Web");
  });

  it("merges recaps from multiple machines and recomputes streaks and totals", () => {
    const a = aggregateEvents({
      events: [
        {
          timestamp: new Date(2026, 7, 1, 10, 0, 0),
          agent: "Claude Code",
          model: "claude-sonnet-4-6",
          sessionId: "s1",
          inputTokens: 1000,
          outputTokens: 500,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
        },
      ],
      year: 2026,
      handle: "work",
      locale: "ko",
    }).recap;

    const b = aggregateEvents({
      events: [
        {
          timestamp: new Date(2026, 7, 2, 22, 0, 0),
          agent: "Codex CLI",
          model: "gpt-5.3-codex",
          sessionId: "s2",
          inputTokens: 2000,
          outputTokens: 1000,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
        },
      ],
      year: 2026,
      handle: "home",
      locale: "ko",
    }).recap;

    const merged = mergeRecaps([a, b], { handle: "mino" });
    expect(RecapSchema.safeParse(merged).success).toBe(true);
    expect(merged.profile.handle).toBe("mino");
    expect(merged.tokens.total).toBe(4500);
    expect(merged.activity.activeDays).toBe(2);
    expect(merged.activity.longestStreakDays).toBe(2);
    expect(merged.dataQuality?.mergedMachines).toBe(2);
  });

  it("matches late-2026 frontier models across Anthropic, OpenAI, Google, and open-weight providers", () => {
    expect(resolveModelPricing("claude-opus-5-6")).toMatchObject({ displayName: "Claude Opus 5.6", input: 4, output: 20, matched: true });
    expect(resolveModelPricing("claude-fable-5-2")).toMatchObject({ displayName: "Claude Fable 5.2", input: 8, output: 40, matched: true });
    expect(resolveModelPricing("gpt-6.3-astra")).toMatchObject({ displayName: "GPT-6.3 Astra", input: 8, output: 40, matched: true });
    expect(resolveModelPricing("gpt-6.2-sol")).toMatchObject({ displayName: "GPT-6.2 Sol", input: 2, output: 10, matched: true });
    expect(resolveModelPricing("gemini-4-carbon")).toMatchObject({ displayName: "Gemini 4 Carbon", input: 4, output: 20, matched: true });
    expect(resolveModelPricing("gemini-4-neon")).toMatchObject({ displayName: "Gemini 4 Neon", input: 3, output: 15, matched: true });
    expect(resolveModelPricing("gemini-4-hydrogen")).toMatchObject({ displayName: "Gemini 4 Hydrogen", input: 1.5, output: 7.5, matched: true });
    expect(resolveModelPricing("deepseek-v4-pro")).toMatchObject({ displayName: "DeepSeek V4-Pro", matched: true });
    expect(resolveModelPricing("qwen4-max")).toMatchObject({ displayName: "Qwen4-Max", matched: true });
    expect(resolveModelPricing("kimi-k3.1")).toMatchObject({ displayName: "Kimi K3", matched: true });
    expect(resolveModelPricing("glm-5.4")).toMatchObject({ displayName: "GLM-5.4", matched: true });
    expect(resolveModelPricing("totally-custom-local-llm")).toMatchObject({ matched: false });
  });
});
