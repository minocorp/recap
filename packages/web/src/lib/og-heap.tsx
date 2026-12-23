import { ImageResponse } from "next/og";
import { KINDS, demo, squarify } from "@minocorp/recap-show";
import { logError } from "@/lib/logger";
import { loadFont } from "@/lib/og-font";

export const OG_SIZE = { width: 1200, height: 630 };
const TOP = 252;
const GAP = 3;

/** Two lines of text over a year of messages, each as large as the tokens it used. */
export async function heapImage({ lead, title, words }: { lead: string; title: string; words: boolean }): Promise<Response> {
  const { rows, tokens } = demo("ko");
  const items = rows
    .map(([t, text]): [number, string] => [tokens?.spent[t]?.[0] ?? 0, text])
    .sort((a, b) => b[0] - a[0])
    .slice(0, 170);
  const cells = squarify(items, 0, TOP, OG_SIZE.width, OG_SIZE.height - TOP);
  const shown = (text: string, w: number, h: number) => words && text.length <= 4 && h > 34 && w > 44;
  const font = await loadFont(`${lead}${title}${items.map(([, x]) => (x.length <= 4 ? x : "")).join("")}`, 800);
  if (!font) logError("og.font_failed", new Error("Preview font could not be loaded"));

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", backgroundColor: "#ffffff", color: "#111111", fontFamily: "Noto", position: "relative" }}>
        <div style={{ position: "absolute", left: 48, top: 34, display: "flex", fontSize: 40, letterSpacing: "-0.03em" }}>{lead}</div>
        <div style={{ position: "absolute", left: 44, top: 88, display: "flex", fontSize: 104, letterSpacing: "-0.045em" }}>{title}</div>
        {cells.map(({ key: text, x, y, w, h }, i) => {
          const kind = KINDS.find((k) => k.test(text)) ?? KINDS[KINDS.length - 1]!;
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: x,
                top: y,
                width: Math.max(1, w - GAP),
                height: Math.max(1, h - GAP),
                backgroundColor: kind.fill,
                color: kind.ink,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: Math.min(h * 0.5, (w * 0.8) / Math.max(1, text.length)),
              }}
            >
              {shown(text, w, h) ? text : ""}
            </div>
          );
        })}
      </div>
    ),
    {
      ...OG_SIZE,
      ...(font ? { fonts: [{ name: "Noto", data: font, weight: 800 as const, style: "normal" as const }] } : {}),
      headers: { "Cache-Control": font ? "public, max-age=86400, stale-while-revalidate=604800" : "no-store" },
    },
  );
}
