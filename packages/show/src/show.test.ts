import { describe, expect, it } from "vitest";
import { demo } from "./demo";
import { decode, encode, linkFor, previewKey, readPreviewKey, type Summary } from "./link";
import { squarify } from "./scenes";
import { KINDS, big, isCommon, kindOf, matcher, scrub } from "./words";

const summary: Summary = {
  year: 2026, total: 40, tokens: 10_236_000_000, word: ["아니", 6], busiest: [20261214, 20], unit: "day",
  days: [20261213, 20261215], tokenDays: null, cols: [10, 20, 10],
};
const raw = (change: (parts: unknown[]) => void) => {
  const parts = JSON.parse(Buffer.from(encode(summary), "base64url").toString()) as unknown[];
  change(parts);
  return Buffer.from(JSON.stringify(parts)).toString("base64url");
};

describe("links", () => {
  it("come back as they were", () => expect(decode(encode(summary))).toEqual(summary));

  it("keep everything but three totals out of the part a server sees", () => {
    const url = new URL(linkFor("https://recap.example/", summary));
    expect(url.pathname).toBe("/f/2026-40-10.2B");
    expect(decode(url.hash.slice(1))?.word?.[0]).toBe("아니");
    expect(decodeURIComponent(url.pathname + url.search)).not.toContain("아니");
  });

  it("make preview keys that can always be read back", () => {
    for (const tokens of [0, 40, 999, 1e3, 999_499, 999_950, 999_499_999, 999_999_999, 9.996e11, 4e12]) {
      const key = previewKey({ year: 2026, total: 1, tokens });
      expect(readPreviewKey(key), key).not.toBeNull();
    }
    for (const bad of ["", "2026", "2026-0-1B", "2026-1-<b>", "1999-1-1B", "2026-1-1B-x"]) expect(readPreviewKey(bad)).toBeNull();
  });

  it("are refused when changed by hand", () => {
    for (const bad of ["", "%%%", "e30", encode(summary).slice(0, -9)]) expect(decode(bad)).toBeNull();
    expect(decode(raw((p) => (p[2] = 0)))).toBeNull();
    expect(decode(raw((p) => (p[5] = [20261214, 41])))).toBeNull();
    expect(decode(raw((p) => (p[7] = [20261399, 20261400])))).toBeNull();
    expect(decode(raw((p) => (p[9] = [1e9])))).toBeNull();
  });

  it("drop a word that is not on the list", () => expect(decode(raw((p) => (p[4] = ["hunter2", 5])))).toMatchObject({ word: null }));
});

describe("words", () => {
  it("covers keys, passwords, addresses and names in paths", () => {
    const text = scrub("비밀번호: hunter2 sk-ant-FAKE1234567890 me@example.com postgres://a:pw1@db/x 10.0.0.5 /Users/alice/app eyJhbGciOiJIUzI1NiJ9.abc password is swordfish");
    for (const secret of ["hunter2", "FAKE", "example.com", "pw1", "10.0.0.5", "alice", "eyJ", "swordfish"]) expect(text).not.toContain(secret);
  });

  it("only writes out short everyday messages", () => {
    expect(["ㅇㅇ", "왜?", "아니 왜", "ok", "do it", "Thanks!"].every(isCommon)).toBe(true);
    expect(["", "홍길동", "아니 홍길동", "fix acme", "ok do it please just go"].some(isCommon)).toBe(false);
  });

  it("does not find a word inside another word", () => {
    const has = (word: string, text: string) => text.search(matcher(word)) >= 0;
    expect(has("아니", "아니 왜")).toBe(true);
    expect(has("아니", "그게 아니면 말고")).toBe(false);
    expect(has("no", "No, undo that")).toBe(true);
    expect(has("no", "you know it")).toBe(false);
    expect(has("a.b", "axb")).toBe(false);
  });

  it("sorts everyday messages by what they were for", () => {
    const kinds = (list: string[]) => new Set(list.map((x) => KINDS.indexOf(kindOf(x))));
    expect(kinds(["아니 그거 말고", "다시", "no not that one", "still broken"])).toEqual(new Set([0]));
    expect(kinds(["ㅇㅇ", "좋아", "yes", "continue"])).toEqual(new Set([1]));
    expect(kinds(["README 업데이트해줘", "add some logs", "왜 이래?"])).toEqual(new Set([2]));
  });

  it("writes large numbers short", () => expect([10_236_000_000, 214e6, 999_950_000, 1500].map(big)).toEqual(["10.2B", "214M", "1B", "1.5K"]));
});

describe("scenes", () => {
  it("fills the space, each part as large as its value", () => {
    const cells = squarify([[6, "a"], [3, "b"], [1, "c"]], 0, 0, 100, 50);
    expect(cells.map((c) => Math.round(c.w * c.h))).toEqual([3000, 1500, 500]);
  });

  it("has an example that answers every question in both languages", () => {
    for (const locale of ["ko", "en"] as const) {
      const { rows, tokens } = demo(locale);
      expect(rows).toHaveLength(1800);
      expect(rows.every(([t], i) => !i || t >= rows[i - 1][0])).toBe(true);
      expect(tokens?.total).toBeGreaterThan(1e9);
    }
  });
});
