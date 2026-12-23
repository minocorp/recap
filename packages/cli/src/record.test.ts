import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mergeCounts } from "./counts.js";
import { readYear } from "./record.js";
import { folderName, ownWords } from "./scan.js";

let home = "";
beforeEach(async () => {
  home = await mkdtemp(path.join(os.tmpdir(), "recap-test-"));
});
afterEach(() => rm(home, { recursive: true, force: true }));

const write = async (file: string, rows: unknown[]) => {
  const full = path.join(home, file);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, `${rows.map((r) => JSON.stringify(r)).join("\n")}\n{"half":`);
};
const at = (minute: number) => Date.UTC(2026, 5, 15, 5, minute);
const iso = (minute: number) => new Date(at(minute)).toISOString();
const typed = (minute: number, display: string, sessionId = "s1") => ({ timestamp: at(minute), display, sessionId, project: path.join(home, "work/app") });
const reply = (id: string, minute: number, output: number, sessionId = "s1") => ({
  type: "assistant", sessionId, timestamp: iso(minute), message: { id, usage: { input_tokens: 10, output_tokens: output, cache_read_input_tokens: 100, cache_creation_input_tokens: 0 } },
});
const user = (minute: number, content: unknown, more: object = {}) => ({ type: "user", sessionId: "app1", entrypoint: "claude-desktop", cwd: path.join(home, "work/site/.claude/worktrees/x"), timestamp: iso(minute), origin: { kind: "human" }, message: { content }, ...more });

describe("readYear", () => {
  it("gives a message every token used until the next one, and counts a streamed reply once", async () => {
    await write(".claude/history.jsonl", [typed(0, "ㅇㅇ"), typed(20, "왜?")]);
    await write(".claude/projects/p/s1.jsonl", [reply("a", 1, 5), reply("a", 1, 90), reply("b", 12, 40), reply("c", 21, 7)]);
    const { year, rows, tokens } = await readYear({ home });
    expect(year).toBe(2026);
    expect(rows).toEqual([[at(0), "ㅇㅇ", "app"], [at(20), "왜?", "app"]]);
    expect(tokens?.total).toBe(200 + 150 + 117);
    expect(tokens?.reread).toBe(300);
    expect(tokens?.spent).toEqual({ [at(0)]: [350, 12 * 6e4], [at(20)]: [117, 6e4] });
  });

  it("does not blame a message for what a slash command used", async () => {
    await write(".claude/history.jsonl", [typed(0, "ㅇㅇ"), typed(5, "/ship")]);
    await write(".claude/projects/p/s1.jsonl", [reply("a", 1, 5), reply("b", 6, 9000)]);
    const { rows, tokens } = await readYear({ home });
    expect(rows.map((r) => r[1])).toEqual(["ㅇㅇ"]);
    expect(tokens?.spent[at(0)]?.[0]).toBe(115);
    expect(tokens?.total).toBe(115 + 9110);
  });

  it("counts a reply once when a session was forked", async () => {
    await write(".claude/projects/p/s1.jsonl", [reply("a", 1, 5)]);
    await write(".claude/projects/p/s2.jsonl", [reply("a", 1, 5, "s2")]);
    expect((await readYear({ home })).tokens?.total).toBe(115);
  });

  it("reads the desktop app, but only what the person wrote", async () => {
    await write(".claude/projects/p/app1.jsonl", [
      user(0, "<system-reminder>private note</system-reminder>\n고쳐줘"),
      user(1, "do not count", { isMeta: true }),
      user(2, "do not count", { origin: { kind: "task-notification" } }),
      user(3, "do not count", { entrypoint: "sdk-cli" }),
      user(4, "do not count", { isSidechain: true }),
      user(5, [{ type: "tool_result", content: "do not count" }]),
      user(6, "[Request interrupted by user]"),
      user(7, "<command-name>/ship</command-name>"),
      user(8, [{ type: "text", text: "계속" }, { type: "image" }]),
    ]);
    expect((await readYear({ home })).rows).toEqual([[at(0), "고쳐줘", "site"], [at(8), "계속", "site"]]);
  });

  it("does not list a typed message twice when the log repeats it", async () => {
    await write(".claude/history.jsonl", [typed(0, "ㅇㅇ")]);
    await write(".claude/projects/p/s1.jsonl", [user(0, "ㅇㅇ", { sessionId: "s1", entrypoint: "cli" }), user(1, "ㄱㄱ", { sessionId: "s9", entrypoint: "cli" })]);
    expect((await readYear({ home })).rows.map((r) => r[1])).toEqual(["ㅇㅇ", "ㄱㄱ"]);
  });

  it("reads Codex, ignoring repeated totals and cached input counted inside input", async () => {
    const count = (minute: number, total: number, last: number) => ({ timestamp: iso(minute), type: "event_msg", payload: { type: "token_count", info: { total_token_usage: { total_tokens: total }, last_token_usage: { input_tokens: last - 10, cached_input_tokens: 20, output_tokens: 10, reasoning_output_tokens: 5, total_tokens: last } } } });
    await write(".codex/history.jsonl", [{ session_id: "c1", ts: at(0) / 1000, text: "해줘" }]);
    await write(".codex/sessions/2026/06/15/r.jsonl", [{ type: "session_meta", timestamp: iso(0), payload: { id: "c1", cwd: path.join(home, "work/tool") } }, count(1, 100, 100), count(2, 100, 100), count(3, 160, 60)]);
    const { rows, tokens } = await readYear({ home });
    expect(rows).toEqual([[at(0), "해줘", "tool"]]);
    expect(tokens).toMatchObject({ total: 160, spent: { [at(0)]: [160, 3 * 6e4] } });
  });

  it("skips the history a forked Codex session starts with, and credits helpers to the message that started them", async () => {
    const meta = (second: number, id: string, more: object = {}) => ({ type: "session_meta", timestamp: new Date(at(second / 60)).toISOString(), payload: { id, cwd: path.join(home, "work/tool"), source: "vscode", ...more } });
    const say = (second: number, message: string) => ({ type: "event_msg", timestamp: new Date(at(second / 60)).toISOString(), payload: { type: "user_message", message } });
    const count = (second: number, total: number, last: number) => ({ type: "event_msg", timestamp: new Date(at(second / 60)).toISOString(), payload: { type: "token_count", info: { total_token_usage: { total_tokens: total }, last_token_usage: { total_tokens: last } } } });
    await write(".codex/sessions/a.jsonl", [meta(0, "a"), say(0, "해줘"), count(60, 100, 100)]);
    await write(".codex/sessions/b.jsonl", [meta(600, "b", { forked_from_id: "a" }), meta(600, "a"), say(600, "해줘"), count(600, 100, 100), say(660, "다시"), count(720, 130, 30)]);
    await write(".codex/sessions/c.jsonl", [meta(120, "c", { source: { subagent: {} }, parent_thread_id: "a" }), meta(120, "a"), say(120, "해줘"), count(120, 100, 100), count(180, 107, 7)]);
    const { rows, tokens } = await readYear({ home });
    expect(rows.map((r) => r[1])).toEqual(["해줘", "다시"]);
    expect(tokens?.total).toBe(137);
    expect(tokens?.spent[at(0)]?.[0]).toBe(107);
    expect(tokens?.spent[at(11)]?.[0]).toBe(30);
  });

  it("unwraps Antigravity messages and leaves guessed token counts out", async () => {
    await write(".gemini/antigravity/brain/k/.system_generated/logs/transcript.jsonl", [{ type: "USER_INPUT", created_at: iso(0), content: "<USER_REQUEST>\n좋아\n</USER_REQUEST>\n<ADDITIONAL_METADATA>secret</ADDITIONAL_METADATA>" }]);
    await write(".cursor/projects/my-app/agent-transcripts/t.jsonl", [{ timestamp: iso(1), role: "user", text: "다시" }]);
    const { rows, tokens } = await readYear({ home });
    expect(rows.map((r) => r[1])).toEqual(["좋아", "다시"]);
    expect(tokens).toBeNull();
  });

  it("keeps counting after the logs are deleted, and saves no words", async () => {
    const keepIn = path.join(home, ".recap");
    await write(".claude/history.jsonl", [typed(0, "비밀 이야기")]);
    await write(".claude/projects/p/s1.jsonl", [reply("a", 1, 5)]);
    const before = await readYear({ home, keepIn });
    await rm(path.join(home, ".claude/projects"), { recursive: true });
    const after = await readYear({ home, keepIn });
    expect(after.tokens).toEqual(before.tokens);
    const saved = await readFile(path.join(keepIn, "2026.json"), "utf8");
    expect(saved).toMatch(/^[\d{}[\]",:.a-z]+$/);
    expect(saved).not.toContain("비밀");
    expect(saved).not.toContain("app");
    expect((await stat(path.join(keepIn, "2026.json"))).mode & 0o077).toBe(0);
    await writeFile(path.join(keepIn, "2026.json"), "{broken");
    expect((await readYear({ home, keepIn })).tokens).toBeNull();
  });

  it("is empty, not broken, on a new computer", async () => {
    expect(await readYear({ home, year: 2026 })).toEqual({ year: 2026, rows: [], tokens: null });
  });
});

describe("parts", () => {
  it("takes the larger count of each hour", () => {
    expect(mergeCounts({ hours: { 1: [5, 1], 2: [9, 2] }, spent: {} }, { hours: { 1: [7, 3], 3: [1, 0] }, spent: {} }).hours).toEqual({ 1: [7, 3], 2: [9, 2], 3: [1, 0] });
  });

  it("names folders", () => {
    expect(folderName("/home/a/app/.claude/worktrees/b/packages", "/home/a")).toBe("app");
    expect(folderName("/home/a", "/home/a")).toBe("");
    expect(folderName("C:\\work\\app\\", "C:\\Users\\a")).toBe("app");
  });

  it("removes what the app added around a message", () => {
    expect(ownWords('<pasted_content id="1">log</pasted_content> 이거 봐줘 <b')).toBe("이거 봐줘 <b");
  });
});
