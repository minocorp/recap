/* The last screen and the saved picture. Both are drawn from a summary, never from messages. */
import { FONT, easeOut, mixColor, wide } from "./ink";
import { fromDay, type Summary } from "./link";
import type { Strings } from "./strings";
import { YES, big } from "./words";

const range = (s: Strings, days: [number, number]) => s.range(s.day(fromDay(days[0])), s.day(fromDay(days[1])));

function labels(s: Strings, sum: Summary, roomy: boolean): string[] {
  if (sum.unit === "month") return sum.cols.map((_, i) => (roomy ? s.month(i) : s.monthShort(i)));
  const a = fromDay(sum.days[0]);
  return sum.cols.map((_, i) => String(new Date(a.getFullYear(), a.getMonth(), a.getDate() + i).getDate()));
}

export function compose(s: Strings, sum: Summary, w: number, h: number, inset: number) {
  // Upright pages stack the numbers over the year. Wide ones set them side by side.
  const side = w > h * 1.15;
  const pad = Math.round(Math.max(20, Math.min(w, h * 1.4) * 0.05));
  const textW = side ? w * 0.38 : w - pad * 2;
  const days = sum.unit === "month" ? "" : range(s, sum.days);
  const hero = sum.tokens ? big(sum.tokens) : s.num(sum.total);
  // Tokens may cover fewer days than the messages do, so their own range is always written next to them.
  const under = sum.tokens ? s.posterTokens(sum.tokenDays ? range(s, sum.tokenDays) : days) : s.posterMessages(days);
  const rows: Array<[string, string]> = [];
  if (sum.tokens) rows.push([s.posterTotal, s.messages(sum.total)]);
  if (sum.word) rows.push([s.posterWord, s.posterWordValue(...sum.word)]);
  rows.push([s.posterDay, `${s.day(fromDay(sum.busiest[0]))}, ${s.messages(sum.busiest[1])}`]);
  const widest = Math.max(wide(under), ...rows.map(([a, b]) => wide(a) + wide(b) + 1.5));
  const text = Math.min(Math.max(15, Math.min(w * 0.036, h * 0.034, 40)), textW / widest);
  const size = Math.min(textW / (wide(hero) * 0.97), h * (side ? 0.32 : 0.2));
  const heroY = pad + text * 2;
  const underY = heroY + size * 0.84 + text * 0.8;
  const rowsY = underY + text * 2.6;
  const x0 = side ? pad * 2 + textW : pad;
  const cw = (w - pad - x0) / sum.cols.length;
  const axis = Math.max(11, Math.min(text * 0.9, cw * 0.5));
  const top = side ? pad : rowsY + text * (1.8 * rows.length + 0.8);
  const floor = h - inset - (inset ? pad * 0.3 : pad) - axis * 1.5;
  return { pad, text, size, title: s.poster(sum.year), hero, under, rows, textW, heroY, underY, rowsY, x0, cw, axis, floor, tall: (floor - top) / Math.max(1, ...sum.cols), cols: sum.cols, labels: labels(s, sum, cw > 40) };
}
export type Layout = ReturnType<typeof compose>;

export function drawPoster(c: CanvasRenderingContext2D, L: Layout, t: number, w: number, h: number) {
  c.fillStyle = mixColor("#ffffff", YES.fill, easeOut(t / 0.7));
  c.fillRect(0, 0, w, h);
  c.fillStyle = YES.ink;
  // The year fills up from its first month to its last.
  L.cols.forEach((n, i) => {
    const tall = n * L.tall * easeOut((t - 0.3 - (i / L.cols.length) * 0.9) / 0.9);
    c.fillRect(L.x0 + L.cw * (i + 0.06), L.floor - tall, L.cw * 0.88, tall);
  });
  c.globalAlpha = easeOut((t - 0.2) / 0.6);
  c.textBaseline = "top";
  c.textAlign = "left";
  c.font = `700 ${L.text}px ${FONT}`;
  c.fillText(L.title, L.pad, L.pad);
  c.fillText(L.under, L.pad, L.underY);
  L.rows.forEach(([a, b], i) => {
    const y = L.rowsY + i * L.text * 1.8;
    c.fillText(a, L.pad, y);
    c.textAlign = "right";
    c.fillText(b, L.pad + L.textW, y);
    c.textAlign = "left";
  });
  c.font = `800 ${L.size}px ${FONT}`;
  c.letterSpacing = `${-L.size * 0.04}px`;
  c.fillText(L.hero, L.pad - L.size * 0.05, L.heroY);
  c.letterSpacing = "0px";
  c.textAlign = "center";
  c.font = `700 ${L.axis}px ${FONT}`;
  L.labels.forEach((l, i) => c.fillText(l, L.x0 + L.cw * (i + 0.5), L.floor + L.axis * 0.55));
  c.textAlign = "left";
  c.globalAlpha = 1;
}

export function posterImage(s: Strings, sum: Summary): Promise<Blob | null> {
  const el = document.createElement("canvas");
  el.width = 1080;
  el.height = 1350;
  drawPoster(el.getContext("2d")!, compose(s, sum, el.width, el.height, 0), 99, el.width, el.height);
  return new Promise((done) => el.toBlob(done, "image/png"));
}
