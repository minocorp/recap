/* Everything a shared link and the poster know. No message text ever enters this object. */
import { WORDS, big } from "./words";

/** A calendar day such as 20261223, the same day in every time zone. */
export type Day = number;

export interface Summary {
  year: number;
  total: number;
  tokens: number;
  /** The word said most, always one from WORDS */
  word: [word: string, times: number] | null;
  busiest: [day: Day, messages: number];
  unit: "month" | "day";
  days: [Day, Day];
  /** Set when tokens were counted for only part of the year */
  tokenDays: [Day, Day] | null;
  /** Messages per month or per day */
  cols: number[];
}

export const toDay = (ms: number): Day => {
  const d = new Date(ms);
  return d.getFullYear() * 1e4 + (d.getMonth() + 1) * 100 + d.getDate();
};
export const fromDay = (day: Day): Date => new Date(Math.floor(day / 1e4), (Math.floor(day / 100) % 100) - 1, day % 100);

export function encode(s: Summary): string {
  const raw = JSON.stringify([3, s.year, s.total, s.tokens, s.word, s.busiest, s.unit === "day" ? 1 : 0, s.days, s.tokenDays, s.cols]);
  return btoa(String.fromCharCode(...new TextEncoder().encode(raw)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

const MAX_COLS = 45;
const isCount = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < 1e7;
const isAmount = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0 && n < 1e15;
const isDay = (d: unknown): d is Day => Number.isInteger(d) && toDay(fromDay(d as Day).getTime()) === d;
const isDays = (v: unknown): v is [Day, Day] => Array.isArray(v) && v.length === 2 && v.every(isDay) && v[0] <= v[1];

/** Anyone can write a link by hand, so every field is checked before it is drawn. */
export function decode(code: string): Summary | null {
  try {
    const bytes = Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
    const raw: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (!Array.isArray(raw) || raw[0] !== 3) return null;
    const [, year, total, tokens, word, busiest, unit, days, tokenDays, cols] = raw as unknown[];
    if (!isCount(year) || year < 2020 || year > 2100 || !isCount(total) || !total || !isAmount(tokens) || !isDays(days)) return null;
    if (!Array.isArray(busiest) || !isDay(busiest[0]) || !isCount(busiest[1]) || busiest[1] > total) return null;
    if (!Array.isArray(cols) || !cols.length || cols.length > MAX_COLS || !cols.every(isCount) || (!unit && cols.length !== 12)) return null;
    const known = Array.isArray(word) && WORDS.includes(word[0]) && isCount(word[1]) && word[1] <= total;
    return {
      year, total, tokens, cols, days,
      word: known ? [word[0], word[1]] : null,
      busiest: [busiest[0], busiest[1]],
      unit: unit ? "day" : "month",
      tokenDays: isDays(tokenDays) ? tokenDays : null,
    };
  } catch {
    return null;
  }
}

/** The part of a link a server sees. It is just enough for a preview picture. */
export const previewKey = (s: Pick<Summary, "year" | "total" | "tokens">): string => `${s.year}-${s.total}-${s.tokens ? big(s.tokens) : 0}`;

export function readPreviewKey(key: string): { year: number; total: number; tokens: string } | null {
  const m = /^(20\d\d)-([1-9]\d{0,6})-(0|\d{1,3}(?:\.\d)?[KMBT])$/.exec(key);
  return m ? { year: Number(m[1]), total: Number(m[2]), tokens: m[3] === "0" ? "" : m[3]! } : null;
}

/** Browsers never send what follows "#", so the rest reaches only the person who opens the link. */
export const linkFor = (site: string, s: Summary): string => `${site.replace(/\/+$/, "")}/f/${previewKey(s)}#${encode(s)}`;
