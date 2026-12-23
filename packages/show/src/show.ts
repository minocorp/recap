// One piece is one message. The same pieces answer one question after another:
// how much was said, how many tokens it took, on what, and on which day.
import type { RigidBody, World } from "@dimforge/rapier2d-compat";
import { demo } from "./demo";
import { FONT, fitText, wide } from "./ink";
import { decode, fromDay, linkFor, toDay, type Summary } from "./link";
import { buildPage } from "./page";
import { compose, drawPoster, posterImage, type Layout } from "./poster";
import { Stage, squarify, type Box, type Place } from "./scenes";
import { strings, type Locale } from "./strings";
import type { Tokens, YearRecord } from "./types";
import { ORDER, WORDS, big, isCommon, kindOf, matcher, scrub, type Kind } from "./words";

export type Source = { kind: "mine"; record: YearRecord } | { kind: "demo"; count?: number } | { kind: "friend"; code: string };

export interface ShowOptions {
  source: Source;
  locale: Locale;
  /** Where shared links open */
  site: string;
  /** Called when someone looking at the example wants their own */
  onMine?: () => void;
}

interface Piece {
  i: number;
  /** Seconds since 1970 */
  t: number;
  /** Milliseconds, as the token counts know it */
  id: number;
  project: string;
  cost: number;
  took: number;
  text: string;
  lines: string[];
  w: number;
  h: number;
  kind: Kind;
  /** May be written out without being picked up */
  plain: boolean;
  open: boolean;
  body: RigidBody | null;
  live: boolean;
  x: number;
  y: number;
  r: number;
  vy: number;
  spots: Array<[CanvasImageSource, number, number, number, number]>;
}
/** The tile for tokens that belong to no message */
interface Unmatched {
  kind: Pick<Kind, "fill" | "ink">;
}
type Shown = Piece | Unmatched;
const isPiece = (p: Shown | null): p is Piece => p !== null && "text" in p;

const LINE = 1.22, PAD_X = 0.42, PAD_Y = 0.3, FOOT = 76, MIN_MESSAGES = 10;
/** Heavier years do not fit on one screen, so an even share is poured. */
const MOST_ON_SCREEN = 4000;

function makePiece([ms, raw, project]: [number, string, string], i: number): Piece {
  const text = scrub(raw.replace(/\s+/g, " ").trim());
  const limit = text.length > 120 ? 17 : 13;
  const lines: string[] = [];
  let rest = "";
  for (const ch of text) {
    if (rest && wide(rest + ch) > limit) {
      const at = rest.lastIndexOf(" ");
      if (at > rest.length * 0.55 && ch !== " ") {
        lines.push(rest.slice(0, at));
        rest = rest.slice(at + 1) + ch;
      } else {
        lines.push(rest);
        rest = ch === " " ? "" : ch;
      }
      if (lines.length === 9) {
        rest = "";
        break;
      }
    } else rest += ch;
  }
  if (rest) lines.push(rest);
  return {
    i, t: ms / 1000, id: ms, project, cost: 0, took: 0, text, lines,
    w: Math.max(...lines.map(wide)) + PAD_X * 2, h: lines.length * LINE + PAD_Y * 2,
    kind: kindOf(text), plain: isCommon(text), open: false, body: null, live: false, x: 0, y: 0, r: 0, vy: 0, spots: [],
  };
}

/** Fills the element with the show. Resolves to a function that takes it away again. */
export async function mount(root: HTMLElement, { source, locale, site, onMine }: ShowOptions): Promise<() => void> {
  const s = strings(locale);
  const el = buildPage(root, s, source.kind);
  root.lang = locale;
  const { canvas } = el;
  const ctx = canvas.getContext("2d")!;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ending = new AbortController();
  const { signal } = ending;
  const stop = () => {
    ending.abort();
    root.replaceChildren();
  };
  const message = (text: string) => {
    el.top.hidden = false;
    el.next.hidden = true;
    el.note.replaceChildren(Object.assign(document.createElement("b"), { textContent: text }));
    return stop;
  };

  /* ---------- the poster ---------- */
  const poster = {
    sum: null as Summary | null,
    layout: null as Layout | null,
    t: 0,
    start(sum: Summary) {
      this.sum = sum;
      this.t = calm ? 99 : 0;
      canvas.ariaLabel = s.posterAlt(sum.year, s.num(sum.total), sum.tokens ? big(sum.tokens) : "");
      el.top.hidden = el.foot.hidden = true;
      el.share.hidden = false;
      this.place();
    },
    place() {
      if (this.sum) this.layout = compose(s, this.sum, W, H, el.share.offsetHeight);
    },
    draw(dt: number) {
      this.t += dt;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (this.layout) drawPoster(ctx, this.layout, this.t, W, H);
    },
  };
  let W = 0, H = 0, dpr = 1;
  const measure = () => {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = root.clientWidth;
    H = root.clientHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
  };
  measure();
  const on = <K extends keyof WindowEventMap>(target: Window | HTMLElement, type: K, run: (e: WindowEventMap[K]) => void) => target.addEventListener(type, run as EventListener, { signal });
  /** Calls draw before every frame until the show is taken away. */
  const run = (draw: (dt: number) => void) => {
    let last = 0;
    const loop = (now: number) => {
      if (signal.aborted) return;
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      draw(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  };
  on(el.again, "click", () => location.reload());
  on(el.mine, "click", () => onMine?.());
  on(el.mineToo, "click", () => onMine?.());
  on(el.save, "click", async () => {
    const { sum } = poster;
    const blob = sum && (await posterImage(s, sum));
    if (!blob) return;
    const file = new File([blob], `recap-${sum.year}.png`, { type: "image/png" });
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) return void navigator.share({ files: [file] }).catch(() => {});
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
  on(el.copy, "click", async () => {
    if (!poster.sum) return;
    const ok = await navigator.clipboard.writeText(linkFor(site, poster.sum)).then(() => true, () => false);
    el.copy.textContent = ok ? s.copied : s.copyFailed;
    setTimeout(() => (el.copy.textContent = s.copy), 1800);
  });
  /* ---------- the record ---------- */
  if (source.kind === "friend") {
    const sum = decode(source.code);
    if (!sum) return message(s.badLink);
    poster.start(sum);
    on(window, "resize", () => {
      measure();
      poster.place();
    });
    run((dt) => poster.draw(dt));
    return stop;
  }
  const record = source.kind === "mine" ? source.record : demo(locale, source.count);
  if (record.rows.length < MIN_MESSAGES) return message(s.empty);

  const RAPIER = (await import("@dimforge/rapier2d-compat")).default;
  try {
    await RAPIER.init();
  } catch {
    return message(s.noGraphics);
  }
  if (signal.aborted) return stop;

  const pieces = record.rows.map(makePiece);
  const { year, tokens } = record;
  const total = pieces.length;
  const every = Math.ceil(total / MOST_ON_SCREEN);
  const heap = every === 1 ? pieces : pieces.filter((p) => p.i % every === 0);
  const date = (t: number) => new Date(t * 1000);
  const day = (t: number) => s.day(date(t));
  const clock = (t: number) => s.clock(date(t));

  // A record of a few weeks is shown by day. Anything longer is shown as the twelve months.
  const span = (() => {
    const midnight = (t: number) => new Date(date(t).getFullYear(), date(t).getMonth(), date(t).getDate()).getTime();
    const start = midnight(pieces[0].t);
    const days = Math.round((midnight(pieces[pieces.length - 1].t) - start) / 864e5) + 1;
    if (days > 45) return { unit: "month" as const, start, count: 12, col: (t: number) => date(t).getMonth() };
    return { unit: "day" as const, start, count: days, col: (t: number) => Math.round((midnight(t) - start) / 864e5) };
  })();
  const wholeYear = span.unit === "month";
  for (const p of pieces) {
    const spent = tokens?.spent[p.id];
    if (spent) [p.cost, p.took] = spent;
  }
  const area = heap.reduce((a, p) => a + p.w * p.h, 0);
  /** Set when tokens were counted for only part of the year */
  const tokenDays = (() => {
    if (!tokens) return null;
    const a = new Date(tokens.from), b = new Date(tokens.to);
    return a.getMonth() === 0 && b.getMonth() === 11 ? null : ([toDay(tokens.from), toDay(tokens.to)] as [number, number]);
  })();
  const tokenDaysText = tokenDays ? s.range(s.day(fromDay(tokenDays[0])), s.day(fromDay(tokenDays[1]))) : "";
  /** The everyday word that set off the most */
  const best = pieces.reduce<Piece | null>((a, p) => (p.plain && p.text.length <= 10 && p.cost > 1e6 && p.cost > (a?.cost ?? 0) ? p : a), null);

  /* ---------- the world ---------- */
  type State = "pour" | "play" | "scene";
  let mode: State = "pour";
  let next = 0;
  const cam = { span: 24, v: 0, want: 24 };
  const headroom = () => (W < 700 ? 184 : 200);
  const first = () => (W < 700 ? 17 : 30);
  const scale = () => W / cam.span;
  const toWorld = (px: number, py: number) => ({ x: (px - W / 2) / scale(), y: (H - FOOT - py) / scale() });
  const topOfView = () => (H - FOOT) / scale();
  const usable = () => Math.max(0.12, (H - headroom() - FOOT) / W);

  const world: World = new RAPIER.World({ x: 0, y: -60 });
  const halfW = Math.max(first() / 2, Math.sqrt(area / 0.8 / usable()) / 2);
  world.createCollider(RAPIER.ColliderDesc.cuboid(halfW * 4, 40).setTranslation(0, -40).setFriction(0.9));
  for (const sign of [-1, 1]) world.createCollider(RAPIER.ColliderDesc.cuboid(40, halfW * 9).setTranslation(sign * (halfW + 40), halfW * 8).setFriction(0.2));
  function drop(p: Piece, x: number, y: number, speed: number) {
    const lim = Math.max(0, halfW - p.w / 2 - 0.2);
    const at = Math.max(-lim, Math.min(lim, x)), angle = (Math.random() - 0.5) * 0.5;
    p.body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(at, y).setRotation(angle).setAngularDamping(0.6));
    world.createCollider(RAPIER.ColliderDesc.cuboid(p.w / 2, p.h / 2).setFriction(0.62).setRestitution(0.06), p.body);
    p.body.userData = p;
    p.body.setLinvel({ x: 0, y: -speed }, true);
    Object.assign(p, { live: true, x: at, y, r: angle, vy: -speed });
  }

  /* ---------- pouring the year ---------- */
  let rate = 5, debt = 0, skip = calm, age = 0, areaIn = 0, counted = 0;
  function pour(dt: number) {
    if (mode !== "pour") return;
    age += dt;
    if (age > 0.6) rate = Math.min(skip ? 900 : 480, rate * Math.exp(dt * (skip ? 3 : 1.7)));
    debt += rate * dt;
    while (debt >= 1 && next < heap.length) {
      debt -= 1;
      const p = heap[next], spread = cam.span * (skip ? 0.45 : Math.min(0.34, 0.1 + rate / 700));
      drop(p, (Math.random() - 0.5) * 2 * spread, topOfView() + 2 + Math.random() * cam.span * 0.12, cam.span * 0.5);
      areaIn += p.w * p.h;
      next++;
    }
    if (next >= heap.length) {
      mode = "play";
      el.when.textContent = `${year}`;
      el.count.textContent = s.num(total);
      offer();
    } else if (next !== counted) {
      counted = next;
      const { t } = heap[next - 1];
      el.count.textContent = s.num(Math.min(total, (next - 1) * every + 1));
      el.when.textContent = wholeYear ? s.month(date(t).getMonth()) : day(t);
    }
  }

  // One button, always in the same place, leads on. Scenes the record cannot fill are skipped.
  let at = 0;
  const steps: Array<{ ready: () => boolean; run: () => void }> = [
    { ready: () => pieces.some((p) => p.cost > 0), run: showSpend },
    { ready: () => folders().length > 1, run: showFolders },
    { ready: () => longestDay() !== null, run: showDay },
    { ready: () => true, run: () => poster.start(summary()) },
  ];
  function offer() {
    while (!steps[at].ready()) at++;
    el.next.hidden = false;
  }

  /* ---------- the questions ---------- */
  const stage = new Stage<Shown>(ctx);
  let onTap: ((p: Shown | null) => void) | null = null, tick: (() => void) | null = null, settled: (() => void) | null = null;
  function heapBox(p: Piece): Box {
    const z = scale();
    return { x: W / 2 + p.x * z, y: H - FOOT - p.y * z, w: p.w * z, h: p.h * z, r: p.r };
  }
  function tell(lead: string, rest = "") {
    const b = document.createElement("b");
    b.textContent = lead;
    el.note.replaceChildren(b, rest);
  }
  function enter(title: string, count: string) {
    if (mode !== "scene") {
      say(null);
      stage.now = new Map(heap.filter((p) => p.live).map((p) => [p, heapBox(p)]));
    }
    mode = "scene";
    el.next.hidden = true;
    el.when.textContent = title;
    el.count.textContent = count;
    el.note.textContent = el.said.textContent = "";
    onTap = tick = settled = null;
  }
  const room = () => ({ x: W < 700 ? 12 : 24, y: headroom(), w: W - (W < 700 ? 24 : 48), h: H - headroom() - FOOT });

  // How much: every message takes the room of the tokens it set off.
  function showSpend() {
    if (!tokens) return;
    enter(s.spend(!tokenDays), "");
    const A = room(), order = pieces.filter((p) => p.cost > 0).sort((a, b) => b.cost - a.cost);
    let matched = 0;
    for (const p of order) matched += p.cost;
    const unmatched = Math.max(0, tokens.total - matched);
    const other: Unmatched = { kind: { fill: "#dcdcdc", ink: "#111111" } };
    const items: Array<[number, Shown]> = order.slice(0, 1200).map((p) => [p.cost, p]);
    if (unmatched > tokens.total * 0.001) items.push([unmatched, other]);
    // Past the first 1,200, pieces would be thinner than a pixel, so they are left out of the picture.
    items.sort((a, b) => b[0] - a[0]);
    const label = (c: CanvasRenderingContext2D, q: Place<Shown>) => {
      if (q.w < 34 || q.h < 22) return;
      const { p } = q, pad = Math.min(10, q.w * 0.08);
      c.fillStyle = p.kind.ink;
      c.textBaseline = "middle";
      c.textAlign = "center";
      if (isPiece(p) && p.plain) {
        const two = q.h > 64, size = fitText(c, p.text, q.w - pad * 2, q.h * (two ? 0.55 : 0.7), 220);
        c.fillText(p.text, q.x, q.y - (two ? size * 0.16 : 0));
        if (two && q.w > 50) {
          const under = Math.max(12, Math.min(18, size * 0.3));
          c.font = `700 ${under}px ${FONT}`;
          c.fillText(big(p.cost), q.x, q.y + size * 0.4 + under * 0.8);
        }
      } else if (q.w > 46) {
        const text = isPiece(p) ? big(p.cost) : s.unmatched;
        fitText(c, text, q.w - pad * 2, q.h * 0.5, 34);
        c.fillText(text, q.x, q.y);
      }
      c.textAlign = "left";
    };
    const gap = W < 700 ? 1 : 2;
    const places = squarify(items, A.x, A.y, A.w, A.h).map((q, i): Place<Shown> => ({ p: q.key, x: q.x + q.w / 2, y: q.y + q.h / 2, w: Math.max(0.5, q.w - gap), h: Math.max(0.5, q.h - gap), wait: Math.min(0.9, i * 0.0016), label }));
    stage.go(places, { time: 1.3, still: calm });
    tick = () => (el.count.textContent = big(tokens.total * Math.min(1, Math.pow(stage.t / 2.2, 2))));
    if (!calm) stage.end += 1.3;
    const lead = () => tell(best ? s.bestSpend(best.text, big(best.cost), s.lasted(best.took)) : s.topSpend(big(order[0].cost)), `${tokenDaysText && s.countedFor(tokenDaysText)}${s.tapPiece}`);
    settled = () => {
      el.count.textContent = big(tokens.total);
      lead();
      offer();
    };
    onTap = (p) => {
      stage.focus = stage.focus === p ? null : p;
      el.said.textContent = "";
      if (!stage.focus) lead();
      else if (!isPiece(p)) tell(s.unmatchedLead(big(unmatched)));
      else {
        tell(s.oneSpend(big(p.cost), s.lasted(p.took)));
        el.said.textContent = `${day(p.t)} ${clock(p.t)}  ${p.text}`;
      }
    };
  }

  // On what: one line per folder, each message at the moment it was said.
  let folderList: Array<{ name: string; list: Piece[]; from: number; to: number }> | null = null;
  function folders() {
    if (folderList) return folderList;
    const by = new Map<string, Piece[]>();
    for (const p of pieces) {
      if (!p.project) continue;
      const list = by.get(p.project);
      if (list) list.push(p);
      else by.set(p.project, [p]);
    }
    return (folderList = [...by].map(([name, list]) => ({ name, list, from: list[0].t, to: list[list.length - 1].t })).sort((a, b) => b.list.length - a.list.length));
  }
  function showFolders() {
    const all = folders();
    enter(s.folders(wholeYear), s.folderCount(all.length));
    const small = W < 700, A = room(), rows = all.slice(0, small ? 8 : 9).sort((a, b) => a.from - b.from);
    const axis = 24, rowH = Math.min(140, (A.h - axis) / rows.length), name = small ? 0 : Math.min(230, W * 0.2), x0 = A.x + name, w = A.w - name;
    const a = wholeYear ? new Date(year, 0, 1).getTime() / 1000 : span.start / 1000;
    const z = wholeYear ? new Date(year + 1, 0, 1).getTime() / 1000 : a + span.count * 86400;
    const bar = small ? rowH * 0.46 : Math.min(46, rowH * 0.66), tw = Math.max(2, Math.min(5, W / 360));
    const inHeap = new Set(heap), places: Array<Place<Shown>> = [];
    rows.forEach((f, i) => {
      const y = A.y + rowH * i + (small ? rowH * 0.7 : rowH / 2);
      for (const p of f.list) if (inHeap.has(p)) places.push({ p, x: x0 + ((p.t - a) / (z - a)) * w, y, w: tw, h: bar, wait: ((p.t - a) / (z - a)) * 1.1 });
    });
    const when = (t: number) => (wholeYear ? s.month(date(t).getMonth()) : day(t));
    const tickLabel = (i: number) => (wholeYear ? (small ? s.monthShort(i) : s.month(i)) : String(new Date(span.start + i * 864e5 + 432e5).getDate()));
    const under = (k: number) => {
      ctx.globalAlpha = k;
      ctx.fillStyle = "#111";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      rows.forEach((f, i) => {
        const y = A.y + rowH * i, size = small ? 17 : Math.min(22, rowH * 0.4);
        ctx.font = `800 ${size}px ${FONT}`;
        let title = f.name;
        while (wide(title) * size > (small ? A.w * 0.55 : name - 20) && title.length > 3) title = `${title.replace(/…$/, "").slice(0, -1)}…`;
        ctx.fillText(title, A.x, small ? y + size : y + rowH / 2);
        ctx.font = `500 ${small ? 13 : 14}px ${FONT}`;
        const note = `${s.range(when(f.from), when(f.to))}, ${s.messages(f.list.length)}`;
        if (small) {
          ctx.textAlign = "right";
          ctx.fillText(note, A.x + A.w, y + size);
          ctx.textAlign = "left";
        } else ctx.fillText(note, A.x, y + rowH / 2 + 19);
        ctx.fillStyle = "#e6e6e6";
        ctx.fillRect(x0, (small ? y + rowH * 0.7 : y + rowH / 2) + bar / 2, w, 1);
        ctx.fillStyle = "#111";
      });
      ctx.font = `700 ${small ? 12 : 14}px ${FONT}`;
      ctx.textAlign = "center";
      for (let i = 0; i < span.count; i++) if (span.count <= 16 || i % 3 === 0) ctx.fillText(tickLabel(i), x0 + (w * (i + 0.5)) / span.count, A.y + rowH * rows.length + axis - 4);
      ctx.textAlign = "left";
      ctx.globalAlpha = 1;
    };
    stage.go(places, { time: 0.9, under, still: calm });
    settled = () => {
      const more = all.length - rows.length;
      tell(s.topFolder(all[0].name, all[0].list.length), more > 0 ? s.moreFolders(rows.length) : "");
      offer();
    };
    onTap = (p) => {
      stage.focus = stage.focus === p ? null : p;
      el.said.textContent = isPiece(stage.focus) ? `${stage.focus.project}, ${day(stage.focus.t)} ${clock(stage.focus.t)}  ${stage.focus.text}` : "";
    };
  }

  // When: the busiest day, played again from its first message to its last.
  // A day ends at five in the morning, so a late night stays with the day it belongs to.
  const dayOf = (p: Piece) => toDay(p.id - 5 * 36e5);
  let longDay: Piece[] | null | undefined;
  function longestDay() {
    if (longDay !== undefined) return longDay;
    const by = new Map<number, Piece[]>();
    for (const p of pieces) {
      const k = dayOf(p);
      const list = by.get(k);
      if (list) list.push(p);
      else by.set(k, [p]);
    }
    const list = [...by.values()].reduce((a, b) => (b.length > a.length ? b : a));
    return (longDay = list.length >= 15 && list[list.length - 1].t - list[0].t > 3 * 3600 ? list : null);
  }
  function showDay() {
    const list = longestDay();
    if (!list) return;
    const A = room(), t0 = list[0].t, t1 = list[list.length - 1].t;
    enter(day(t0), clock(t0));
    const start = new Date(t0 * 1000).setMinutes(0, 0, 0) / 1000, hours = Math.floor((t1 - start) / 3600) + 1;
    const cw = A.w / hours, per = Array<number>(hours).fill(0), col = (p: Piece) => Math.floor((p.t - start) / 3600);
    for (const p of list) per[col(p)]++;
    const most = Math.max(...per), floor = A.y + A.h - 24, bh = Math.min((A.h - 30) / most, cw * 0.6, 40), long = calm ? 0 : 6.5;
    per.fill(0);
    const label = (c: CanvasRenderingContext2D, q: Place<Shown>) => {
      if (!isPiece(q.p) || !q.p.plain || q.h < 13) return;
      c.fillStyle = q.p.kind.ink;
      c.textAlign = "center";
      c.textBaseline = "middle";
      fitText(c, q.p.text, q.w * 0.84, q.h * 0.66, 18);
      c.fillText(q.p.text, q.x, q.y);
      c.textAlign = "left";
    };
    const places = list.map((p): Place<Shown> => {
      const x = A.x + cw * (col(p) + 0.5), w = cw * 0.9;
      // Nothing of the day is on screen until its minute comes round.
      return { p, x, y: floor - bh * (per[col(p)]++ + 0.5), w, h: Math.max(0.8, bh - Math.min(1.5, bh * 0.15)), wait: 0.7 + ((p.t - t0) / (t1 - t0)) * long, from: { x, y: A.y - 40, w, h: 0, r: 0 }, label };
    });
    const under = (k: number) => {
      ctx.globalAlpha = k;
      ctx.fillStyle = "#111";
      ctx.font = `700 ${W < 700 ? 12 : 14}px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      for (let i = 0; i < hours; i++) if (cw > 24 || i % 3 === 0) ctx.fillText(String(date(start + i * 3600).getHours()), A.x + cw * (i + 0.5), A.y + A.h - 4);
      ctx.textAlign = "left";
      ctx.globalAlpha = 1;
    };
    stage.go(places, { time: 0.32, under, still: calm });
    tick = () => (el.count.textContent = clock(t0 + (t1 - t0) * Math.max(0, Math.min(1, (stage.t - 0.7) / Math.max(0.01, long)))));
    settled = () => {
      el.count.textContent = s.messages(list.length);
      tell(s.dayLead(clock(t0), clock(t1), date(t0).getDate() !== date(t1).getDate()), s.dayRest(wholeYear));
      offer();
    };
    onTap = (p) => {
      if (!stage.done) {
        stage.t = stage.end;
        return;
      }
      stage.focus = stage.focus === p ? null : p;
      el.said.textContent = isPiece(stage.focus) ? `${clock(stage.focus.t)}  ${stage.focus.text}` : "";
    };
  }
  function drawScene(dt: number) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, W, H);
    stage.draw(dt, H);
    if (!stage.done) tick?.();
    else if (settled) {
      const run = settled;
      settled = null;
      run();
    }
  }

  /* ---------- the end ---------- */
  function summary(): Summary {
    const cols = Array<number>(span.count).fill(0), days = new Map<number, number>();
    for (const p of pieces) {
      cols[span.col(p.t)]++;
      const d = dayOf(p);
      days.set(d, (days.get(d) ?? 0) + 1);
    }
    const said = WORDS.map((w): [string, number] => [w, pieces.filter((p) => p.text.search(matcher(w)) >= 0).length]).reduce((a, b) => (b[1] > a[1] ? b : a));
    return {
      year, total, tokens: tokens?.total ?? 0, tokenDays, unit: span.unit, days: [toDay(pieces[0].id), toDay(pieces[pieces.length - 1].id)], cols,
      word: said[1] ? said : null, busiest: [...days].reduce((a, b) => (b[1] > a[1] ? b : a)),
    };
  }

  /* ---------- hands ---------- */
  let held: { p: Piece; lx: number; ly: number } | null = null, pointer = { x: 0, y: 0 }, hover: Piece | null = null;
  function pick(px: number, py: number): Piece | null {
    const at = toWorld(px, py);
    let hit: Piece | null = null;
    world.intersectionsWithPoint(at, (c) => {
      const p = c.parent()?.userData as Piece | undefined;
      if (p) hit = p;
      return !hit;
    });
    if (hit) return hit;
    let near = 14 / scale();
    for (const p of pieces) {
      if (!p.live) continue;
      const d = Math.hypot(Math.max(0, Math.abs(p.x - at.x) - p.w / 2), Math.max(0, Math.abs(p.y - at.y) - p.h / 2));
      if (d < near) {
        near = d;
        hit = p;
      }
    }
    return hit;
  }
  // Only the piece you pick up opens, and it closes again when you pick another.
  function say(p: Piece | null) {
    if (hover) hover.open = false;
    hover = p;
    if (p) p.open = true;
    el.said.textContent = p ? `${day(p.t)} ${clock(p.t)}  ${p.text}` : "";
  }
  on(canvas, "pointerdown", (e) => {
    if (mode === "scene") {
      const p = stage.at(e.clientX, e.clientY);
      if (p || stage.focus || !stage.done) onTap?.(p);
      return;
    }
    if (mode === "pour") {
      skip = true;
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    pointer = { x: e.clientX, y: e.clientY };
    const p = pick(e.clientX, e.clientY);
    if (p) {
      const at = toWorld(e.clientX, e.clientY), dx = at.x - p.x, dy = at.y - p.y;
      held = { p, lx: dx * Math.cos(-p.r) - dy * Math.sin(-p.r), ly: dx * Math.sin(-p.r) + dy * Math.cos(-p.r) };
      canvas.style.cursor = "grabbing";
    }
    say(p);
  });
  on(canvas, "pointermove", (e) => {
    pointer = { x: e.clientX, y: e.clientY };
    if (mode === "play" && !held && e.pointerType === "mouse") canvas.style.cursor = pick(e.clientX, e.clientY) ? "grab" : "default";
  });
  const release = () => {
    held = null;
    canvas.style.cursor = "default";
  };
  on(canvas, "pointerup", release);
  on(canvas, "pointercancel", release);
  on(canvas, "contextmenu", (e) => e.preventDefault());
  on(window, "keydown", (e) => {
    if (e.code === "Space" && e.target === canvas) skip = true;
  });
  on(el.next, "click", () => steps[at++].run());
  /* ---------- one step ---------- */
  function step(dt: number) {
    world.gravity = { x: 0, y: -Math.max(60, cam.span * 1.5) };
    world.timestep = dt;
    const cap = Math.max(40, cam.span * 1.1);
    if (held) {
      const { p, lx, ly } = held, at = toWorld(pointer.x, pointer.y);
      let vx = (at.x - p.x - lx * Math.cos(p.r) + ly * Math.sin(p.r)) * 16, vy = (at.y - p.y - lx * Math.sin(p.r) - ly * Math.cos(p.r)) * 16;
      const v = Math.hypot(vx, vy), most = cap * 1.6;
      if (v > most) {
        vx *= most / v;
        vy *= most / v;
      }
      p.body?.setLinvel({ x: vx, y: vy }, true);
      p.body?.setAngvel(p.body.angvel() * 0.9, true);
    }
    world.step();
    world.forEachActiveRigidBody((b) => {
      const p = b.userData as Piece | undefined;
      if (!p) return;
      const v = b.linvel(), at = b.translation();
      p.x = at.x;
      p.y = at.y;
      p.r = b.rotation();
      p.vy = v.y;
      if (v.y < -cap) b.setLinvel({ x: v.x, y: -cap }, true);
    });
  }
  const settle = (n: number) => {
    for (let i = 0; i < n; i++) step(1 / 60);
  };
  function moveCamera(dt: number) {
    let reach = 0, n = 0;
    const tops: number[] = [];
    for (const p of pieces) {
      if (!p.live || (Math.abs(p.vy) > cam.span * 0.12 && n > 2)) continue;
      n++;
      reach = Math.max(reach, Math.abs(p.x) + p.w / 2);
      tops.push(p.y + p.h / 2);
    }
    if (n && !held) {
      tops.sort((a, b) => a - b);
      const fit = Math.max(first(), tops[Math.min(tops.length - 1, Math.floor(tops.length * 0.985))] / usable(), reach * 2.02);
      // While pouring, stay ahead of the heap instead of chasing it.
      const ahead = mode === "pour" ? halfW * 2 * Math.sqrt(areaIn / area) : 0;
      cam.want = Math.min(halfW * 2, Math.max(fit, ahead));
      if (mode === "pour") cam.want = Math.max(cam.want, cam.span);
    }
    if (calm) cam.span = cam.want;
    else {
      cam.v += ((Math.log(cam.want) - Math.log(cam.span)) * 10.24 - cam.v * 6.4) * dt;
      cam.span *= Math.exp(cam.v * dt);
    }
  }

  /* ---------- drawing the heap ---------- */
  function paint(c: CanvasRenderingContext2D, p: Piece, z: number) {
    const gap = Math.min(0.05, 0.9 / z) + 0.02;
    c.fillStyle = p.kind.fill;
    c.fillRect((-p.w / 2 + gap) * z, (-p.h / 2 + gap) * z, (p.w - gap * 2) * z, (p.h - gap * 2) * z);
    c.font = `700 ${z}px ${FONT}`;
    c.textBaseline = "middle";
    c.fillStyle = p.kind.ink;
    // Only everyday words are written out. Anything else stays blank until it is picked up.
    if (p.open || p.plain) p.lines.forEach((line, i) => c.fillText(line, (-p.w / 2 + PAD_X) * z, (-p.h / 2 + PAD_Y + (i + 0.54) * LINE) * z));
  }
  // Pieces are painted once into sheets at two sizes. Close up there are few, so those are drawn live.
  const SHEET = 2048;
  const base = Math.max(6, (canvas.width / (halfW * 2)) * 1.1);
  const levels = [base, base * 2].map((z) => ({ z, c: null as CanvasRenderingContext2D | null, x: 0, y: 0, tall: 0 }));
  function spot(p: Piece, i: number) {
    if (p.spots[i]) return p.spots[i];
    const l = levels[i], w = Math.ceil(p.w * l.z) + 2, h = Math.ceil(p.h * l.z) + 2;
    if (l.x + w > SHEET) {
      l.x = 0;
      l.y += l.tall;
      l.tall = 0;
    }
    if (!l.c || l.y + h > SHEET) {
      const sheet = document.createElement("canvas");
      sheet.width = sheet.height = SHEET;
      l.c = sheet.getContext("2d")!;
      l.x = l.y = l.tall = 0;
    }
    l.c.setTransform(1, 0, 0, 1, l.x + w / 2, l.y + h / 2);
    paint(l.c, p, l.z);
    p.spots[i] = [l.c.canvas, l.x, l.y, w, h];
    l.x += w;
    l.tall = Math.max(l.tall, h);
    return p.spots[i];
  }
  function drawPiece(p: Piece, z: number, i: number) {
    const x = canvas.width / 2 + p.x * z, y = (H - FOOT) * dpr - p.y * z, reach = (p.w + p.h) * z;
    if (y - reach > canvas.height || y + reach < 0) return;
    const c = Math.cos(p.r), n = Math.sin(p.r);
    if (i >= 0 && !p.open) {
      const k = z / levels[i].z, [img, sx, sy, w, h] = spot(p, i);
      ctx.setTransform(c * k, -n * k, n * k, c * k, x, y);
      ctx.drawImage(img, sx, sy, w, h, -w / 2, -h / 2, w, h);
    } else {
      ctx.setTransform(c, -n, n, c, x, y);
      paint(ctx, p, z);
    }
    if (p === hover) {
      ctx.lineWidth = 3 * dpr;
      ctx.strokeStyle = p.kind === ORDER ? "#f23d2c" : "#111";
      ctx.setTransform(c, -n, n, c, x, y);
      ctx.strokeRect((-p.w / 2) * z, (-p.h / 2) * z, p.w * z, p.h * z);
    }
  }
  function drawHeap() {
    const z = scale() * dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const i = levels.findIndex((l) => l.z >= z * 0.92);
    // Fill the sheets before drawing from them. Safari copies a whole sheet each time it is drawn after being painted.
    if (i >= 0 && pieces.some((p) => p.live && !p.open && !p.spots[i])) {
      for (const p of pieces) if (p.live && !p.open) spot(p, i);
      if (mode === "pour") for (const p of heap.slice(next, next + 160)) spot(p, i);
    }
    for (const p of pieces) if (p.live && p !== hover) drawPiece(p, z, i);
    if (hover?.live) drawPiece(hover, z, i);
  }

  /* ---------- start ---------- */
  on(window, "resize", () => {
    measure();
    poster.place();
    // Lay the current scene out again for the new size.
    if (!poster.sum && mode === "scene" && stage.done && at > 0) steps[at - 1].run();
  });
  cam.span = cam.want = first();
  drop(heap[0], 0, topOfView() * 0.95, 4);
  next = 1;
  areaIn = heap[0].w * heap[0].h;
  el.next.hidden = true;
  tell(s.piece(every), [source.kind === "demo" ? s.example : "", wholeYear ? "" : s.range(day(pieces[0].t), day(pieces[pieces.length - 1].t))].filter(Boolean).join(" "));
  if (calm) settle(90);
  canvas.focus({ preventScroll: true });
  let left = 0;
  run((dt) => {
    if (poster.sum) poster.draw(dt);
    else if (mode === "scene") drawScene(dt);
    else {
      left = Math.min(left + dt, 1 / 30);
      while (left >= 1 / 60) {
        pour(1 / 60);
        step(1 / 60);
        left -= 1 / 60;
      }
      moveCamera(dt);
      drawHeap();
    }
  });

  return () => {
    stop();
    world.free();
  };
}
