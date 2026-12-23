/* Measuring and drawing text. */
export const FONT = '"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",system-ui,sans-serif';

let ruler: CanvasRenderingContext2D | null = null;
const widths = new Map<string, number>();

/** How wide a bold text is, in units of its own size. */
export function wide(text: string): number {
  let w = 0;
  for (const ch of text) {
    let c = widths.get(ch);
    if (c === undefined) {
      if (!ruler) {
        ruler = document.createElement("canvas").getContext("2d")!;
        ruler.font = `700 100px ${FONT}`;
      }
      c = ruler.measureText(ch).width / 100;
      widths.set(ch, c);
    }
    w += c;
  }
  return w;
}

/** Sets the largest font that fits and returns its size. */
export function fitText(c: CanvasRenderingContext2D, text: string, w: number, h: number, most: number): number {
  const size = Math.min(most, h, w / wide(text));
  c.font = `800 ${size}px ${FONT}`;
  return size;
}

export const mixColor = (a: string, b: string, t: number): string => {
  const part = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(part(a, i) + (part(b, i) - part(a, i)) * t)).join()})`;
};
export const easeOut = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(1 - t, 4));
