// Claude Code deletes full logs after 30 days, and the token counts go with them.
// So each run saves its counts, as numbers only, and the next run carries on from there.
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

type Pairs = Record<number, [number, number]>;

export interface Counts {
  /** Hour since 1970: tokens, and how many of them were re-read */
  hours: Pairs;
  /** Message time: tokens it set off, and how long that took in milliseconds */
  spent: Pairs;
}

const isPairs = (v: unknown): v is Pairs =>
  typeof v === "object" && v !== null && Object.entries(v).every(([k, p]) => Number.isFinite(Number(k)) && Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0));

/** A past hour never gains tokens, it can only lose logs. So the larger count is the true one. */
export function mergeCounts(a: Counts, b: Counts): Counts {
  const larger = (x: Pairs, y: Pairs): Pairs => {
    const out: Pairs = { ...x };
    for (const [k, p] of Object.entries(y)) {
      const old = out[Number(k)];
      if (!old || p[0] > old[0]) out[Number(k)] = p;
    }
    return out;
  };
  return { hours: larger(a.hours, b.hours), spent: larger(a.spent, b.spent) };
}

export async function remember(now: Counts, year: number, dir?: string): Promise<Counts> {
  if (!dir) return now;
  const file = path.join(dir, `${year}.json`);
  let old: Counts = { hours: {}, spent: {} };
  try {
    const raw = JSON.parse(await readFile(file, "utf8")) as Partial<Counts> | null;
    if (isPairs(raw?.hours) && isPairs(raw?.spent)) old = { hours: raw.hours, spent: raw.spent };
  } catch {
    // First run, or a file that cannot be read. This run's counts replace it.
  }
  const merged = mergeCounts(old, now);
  await mkdir(dir, { recursive: true, mode: 0o700 });
  await writeFile(`${file}.tmp`, JSON.stringify(merged), { mode: 0o600 });
  await rename(`${file}.tmp`, file);
  return merged;
}
