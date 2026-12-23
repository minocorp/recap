// The same pieces, rearranged to answer one question after another.
// A scene is a list of places. Pieces fly from wherever they are now to where the scene wants them.
import type { Kind } from "./words";

export interface Cell<K> {
  key: K;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** items: [value, key], largest first. Returns rectangles whose areas follow the values. */
export function squarify<K>(items: Array<[value: number, key: K]>, x: number, y: number, w: number, h: number): Array<Cell<K>> {
  const sum = items.reduce((a, [v]) => a + v, 0);
  const out: Array<Cell<K>> = [];
  if (!sum) return out;
  const k = (w * h) / sum;
  let row: Array<[number, K]> = [];
  let area = 0;
  let i = 0;
  const worst = (r: Array<[number, K]>, s: number, side: number) => Math.max((side * side * r[0][0] * k) / (s * s), (s * s) / (side * side * r[r.length - 1][0] * k));
  const flush = () => {
    const side = Math.min(w, h);
    const deep = area / side;
    let at = 0;
    for (const [v, key] of row) {
      const len = (v * k) / deep;
      out.push(w >= h ? { key, x, y: y + at, w: deep, h: len } : { key, x: x + at, y, w: len, h: deep });
      at += len;
    }
    if (w >= h) {
      x += deep;
      w -= deep;
    } else {
      y += deep;
      h -= deep;
    }
    row = [];
    area = 0;
  };
  while (i < items.length) {
    const next = [...row, items[i]];
    const s = area + items[i][0] * k;
    const side = Math.min(w, h);
    if (row.length && worst(next, s, side) > worst(row, area, side)) flush();
    else {
      row = next;
      area = s;
      i++;
    }
  }
  if (row.length) flush();
  return out;
}

const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
}
/** Anything a stage can draw */
export interface Actor {
  kind: Pick<Kind, "fill" | "ink">;
}
/** Where a piece should end up. x and y are its centre. */
export interface Place<P extends Actor> {
  p: P;
  x: number;
  y: number;
  w: number;
  h: number;
  r?: number;
  wait?: number;
  /** Where it comes from, when that is not where it is now */
  from?: Box;
  label?: (c: CanvasRenderingContext2D, place: Place<P>) => void;
}
interface Leaving {
  kind: Actor["kind"];
  box: Box;
  v: number;
  spin: number;
}

export class Stage<P extends Actor> {
  /** The box each piece is drawn in right now */
  now = new Map<P, Box>();
  focus: P | null = null;
  t = 0;
  end = 0;
  private moves: Array<{ to: Place<P>; from: Box }> = [];
  private leaving: Leaving[] = [];
  private dim = 0;
  private time = 0.9;
  private under: ((shown: number) => void) | undefined;

  constructor(private readonly ctx: CanvasRenderingContext2D) {}

  go(places: Array<Place<P>>, { time = 0.9, under, still = false }: { time?: number; under?: (shown: number) => void; still?: boolean } = {}) {
    const kept = new Set(places.map((q) => q.p));
    this.moves = places.map((to) => ({ to, from: to.from ?? this.now.get(to.p) ?? { x: to.x, y: to.y, w: 0, h: 0, r: 0 } }));
    this.leaving = [...this.now].filter(([p]) => !kept.has(p)).map(([p, box]) => ({ kind: p.kind, box, v: -Math.random() * 260, spin: (Math.random() - 0.5) * 3 }));
    this.t = still ? 99 : 0;
    this.time = time;
    this.under = under;
    this.focus = null;
    this.dim = 0;
    this.end = places.reduce((a, q) => Math.max(a, (q.wait ?? 0) + time), 0);
  }

  get done() {
    return this.t >= this.end;
  }

  at(x: number, y: number): P | null {
    let best: P | null = null;
    let near = 12;
    let size = Infinity;
    for (const [p, b] of this.now) {
      const d = Math.hypot(Math.max(0, Math.abs(b.x - x) - b.w / 2), Math.max(0, Math.abs(b.y - y) - b.h / 2));
      if (d < near || (d === near && b.w * b.h < size)) {
        near = d;
        best = p;
        size = b.w * b.h;
      }
    }
    return best;
  }

  private box(b: Box, fill: string) {
    const c = this.ctx;
    c.fillStyle = fill;
    if (!b.r) return c.fillRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
    c.save();
    c.translate(b.x, b.y);
    c.rotate(-b.r);
    c.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
    c.restore();
  }

  draw(dt: number, bottom: number) {
    const c = this.ctx;
    this.t += dt;
    this.dim += ((this.focus ? 1 : 0) - this.dim) * Math.min(1, dt * 7);
    const now = new Map<P, Box>();
    this.under?.(Math.min(1, this.t / 0.6));
    for (const { to, from } of this.moves) {
      const u = ease((this.t - (to.wait ?? 0)) / this.time);
      if (!u && !from.w) continue;
      const turn = Math.atan2(Math.sin(from.r), Math.cos(from.r));
      const mid = (a: number, b: number) => a + (b - a) * u;
      const b = { x: mid(from.x, to.x), y: mid(from.y, to.y), w: mid(from.w, to.w), h: mid(from.h, to.h), r: mid(turn, to.r ?? 0) };
      now.set(to.p, b);
      c.globalAlpha = this.focus && this.focus !== to.p ? 1 - this.dim * 0.8 : 1;
      this.box(b, to.p.kind.fill);
      if (u === 1) to.label?.(c, to);
    }
    c.globalAlpha = 1;
    for (const q of this.leaving) {
      q.v += dt * 2600;
      q.box = { ...q.box, y: q.box.y + q.v * dt, r: q.box.r + q.spin * dt };
      if (q.box.y - q.box.w < bottom) this.box(q.box, q.kind.fill);
    }
    this.now = now;
  }
}
