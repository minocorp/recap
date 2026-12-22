import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { RecapSchema } from "@minocorp/recap-schema";
import { afterEach, describe, expect, it } from "vitest";
import { aggregateEvents } from "./aggregate.js";
import { parseClaudeCode } from "./parsers/claude-code.js";
import { parseCodex } from "./parsers/codex.js";
import { redactText } from "./redact.js";

const tempDirs: string[] = [];

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true });
  }
});

describe("@minocorp/recap CLI", () => {
  it("redacts API keys, emails, and local home paths", () => {
    const clean = redactText("Check /Users/alice/work with sk-ant-1234567890abcdef1234 and alice@example.com");
    expect(clean).not.toContain("alice");
    expect(clean).not.toContain("sk-ant");
    expect(clean).toContain("[REDACTED_KEY]");
    expect(clean).toContain("[REDACTED_EMAIL]");
    expect(clean).toContain("~/work");
  });

  it("deduplicates Claude Code assistant usage rows by message.id and aggregates cleanly", async () => {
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
      // Duplicate streamed message.id — only the max usage row should count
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
    // Claude: 1000 + 450 + 5000 + 200 = 6650; Codex: 1500 + 600 + 2500 = 4600; total = 11250
    expect(recap.tokens.total).toBe(11250);
    expect(recap.breakdown.agents.length).toBe(2);
    expect(recap.activity.activeDays).toBe(2);
    expect(digestMarkdown).toContain("Claude Code");
    expect(digestMarkdown).toContain("Codex CLI");
  });
});
