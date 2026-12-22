"use client";

import { useEffect, useRef } from "react";
import type { Locale, TimelineView } from "@minocorp/recap-schema";

export interface ChartTheme {
  fg: string;
  muted: string;
  faint: string;
  barEmpty: string;
}

export const DARK_CHART_THEME: ChartTheme = {
  fg: "#FFFFFF",
  muted: "rgba(255,255,255,0.52)",
  faint: "rgba(255,255,255,0.12)",
  barEmpty: "rgba(255,255,255,0.08)",
};

export const LIGHT_CHART_THEME: ChartTheme = {
  fg: "#09090B",
  muted: "rgba(9,9,11,0.52)",
  faint: "rgba(9,9,11,0.12)",
  barEmpty: "rgba(9,9,11,0.07)",
};

export const MONO_FONT_STACK = '"JetBrains Mono", "SF Mono", ui-monospace, Menlo, monospace';
export const SANS_FONT_STACK = '"Noto Sans KR", -apple-system, BlinkMacSystemFont, "SF Pro Display", "Apple SD Gothic Neo", sans-serif';

export function drawTimelineOnContext(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  w: number,
  h: number,
  timeline: TimelineView,
  locale: Locale,
  theme: ChartTheme,
  opts?: { hoverIndex?: number; compactLabels?: boolean; scale?: number },
) {
  const hoverIndex = opts?.hoverIndex ?? -1;
  const compactLabels = opts?.compactLabels ?? false;
  const scale = opts?.scale ?? 1;

  const items = timeline.buckets;
  const n = items.length;
  if (n === 0) return;

  const maxT = Math.max(1, ...items.map((b) => b.total));
  const padB = Math.round(30 * scale);
  const plotH = h - padB - Math.round(8 * scale);
  const step = w / n;
  const barW = Math.max(4 * scale, step * (n > 20 ? 0.62 : 0.56));
  const radius = Math.round(3 * scale);

  ctx.fillStyle = theme.faint;
  ctx.fillRect(x0, y0 + plotH, w, Math.max(1, Math.round(scale)));

  for (let i = 0; i < n; i++) {
    const bucket = items[i]!;
    const cx = x0 + i * step + step / 2;
    const bx = cx - barW / 2;
    let curY = y0 + plotH;

    if (bucket.stacks.length === 0) {
      ctx.fillStyle = theme.barEmpty;
      ctx.fillRect(bx, curY - 3 * scale, barW, 3 * scale);
    } else {
      bucket.stacks.forEach((seg, sIdx) => {
        const segH = Math.max(3 * scale, (seg.value / maxT) * plotH);
        ctx.fillStyle = seg.color;
        ctx.globalAlpha = hoverIndex === -1 || hoverIndex === i ? 1 : 0.28;
        const gap = sIdx > 0 ? 2 * scale : 0;
        const drawH = Math.max(2 * scale, segH - gap);
        ctx.beginPath();
        if (typeof ctx.roundRect === "function") {
          ctx.roundRect(bx, curY - segH, barW, drawH, radius);
        } else {
          ctx.rect(bx, curY - segH, barW, drawH);
        }
        ctx.fill();
        curY -= segH;
      });
    }
    ctx.globalAlpha = 1;

    const showLabel =
      n > 14
        ? i === 0 || i === Math.floor(n / 4) || i === Math.floor(n / 2) || i === Math.floor((n * 3) / 4) || i === n - 1
        : !compactLabels || i % 2 === 0 || i === n - 1;

    if (showLabel) {
      const label = locale === "ko" ? bucket.labelKo : bucket.labelEn;
      ctx.fillStyle = hoverIndex === i ? theme.fg : theme.muted;
      ctx.font = `500 ${Math.round(12 * scale)}px ${MONO_FONT_STACK}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(label, cx, y0 + plotH + Math.round(10 * scale));
    }
  }
}

export function drawHoursOnContext(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  w: number,
  h: number,
  byHour: number[],
  theme: ChartTheme,
  scale = 1,
  hoverIndex = -1,
) {
  const max = Math.max(1, ...byHour);
  let peakH = 0;
  let peakVal = -1;
  byHour.forEach((v, idx) => {
    if (v > peakVal) {
      peakVal = v;
      peakH = idx;
    }
  });

  const padB = Math.round(26 * scale);
  const plotH = h - padB - Math.round(10 * scale);
  const step = w / 24;
  const barW = Math.max(4 * scale, step * 0.56);
  const radius = Math.round(2 * scale);

  ctx.fillStyle = theme.faint;
  ctx.fillRect(x0, y0 + plotH, w, Math.max(1, Math.round(scale)));

  for (let i = 0; i < 24; i++) {
    const v = byHour[i] ?? 0;
    const x = x0 + i * step + (step - barW) / 2;
    const bh = v <= 0 ? 2 * scale : Math.max(4 * scale, (v / max) * plotH);
    const isPeak = i === peakH && v > 0;
    const isActive = hoverIndex === i;
    ctx.fillStyle = isPeak || isActive ? "#E07A5F" : theme.fg;
    ctx.globalAlpha =
      hoverIndex >= 0
        ? isActive
          ? 1
          : 0.16
        : isPeak
          ? 1
          : v <= 0
            ? 0.1
            : 0.22 + (v / max) * 0.48;
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") {
      ctx.roundRect(x, y0 + plotH - bh, barW, bh, radius);
    } else {
      ctx.rect(x, y0 + plotH - bh, barW, bh);
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const marks = [0, 6, 12, 18, 23];
  ctx.fillStyle = theme.muted;
  ctx.font = `500 ${Math.round(12 * scale)}px ${MONO_FONT_STACK}`;
  ctx.textBaseline = "top";
  for (const m of marks) {
    ctx.textAlign = m === 0 ? "left" : m === 23 ? "right" : "center";
    ctx.fillText(`${String(m).padStart(2, "0")}h`, x0 + (m / 23) * w, y0 + plotH + Math.round(9 * scale));
  }
}

export function TimelineCanvas({
  timeline,
  locale,
  theme = DARK_CHART_THEME,
  compactLabels = false,
  hoverIndex = -1,
  onHoverChange,
  width = 560,
  height = 250,
  className = "w-full h-48",
}: {
  timeline: TimelineView;
  locale: Locale;
  theme?: ChartTheme;
  compactLabels?: boolean;
  hoverIndex?: number;
  onHoverChange?: (idx: number) => void;
  width?: number;
  height?: number;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = typeof window !== "undefined" ? Math.min(2, window.devicePixelRatio || 1) : 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);
    drawTimelineOnContext(ctx, 6, 8, width - 12, height - 10, timeline, locale, theme, {
      hoverIndex,
      compactLabels,
      scale: 1,
    });
    ctx.restore();
  }, [timeline, locale, theme, compactLabels, hoverIndex, width, height]);

  const computeIdx = (clientX: number, rect: DOMRect) => {
    const ratio = (clientX - rect.left) / Math.max(1, rect.width);
    return Math.max(0, Math.min(timeline.buckets.length - 1, Math.floor(ratio * timeline.buckets.length)));
  };

  return (
    <canvas
      ref={ref}
      className={className}
      onMouseMove={
        onHoverChange
          ? (e) => {
              onHoverChange(computeIdx(e.clientX, e.currentTarget.getBoundingClientRect()));
            }
          : undefined
      }
      onMouseLeave={onHoverChange ? () => onHoverChange(-1) : undefined}
      onClick={
        onHoverChange
          ? (e) => {
              e.stopPropagation();
              const idx = computeIdx(e.clientX, e.currentTarget.getBoundingClientRect());
              onHoverChange(hoverIndex === idx ? -1 : idx);
            }
          : undefined
      }
    />
  );
}

export function HoursCanvas({
  byHour,
  theme = DARK_CHART_THEME,
  hoverIndex = -1,
  onHoverChange,
  width = 560,
  height = 200,
  className = "w-full h-40",
}: {
  byHour: number[];
  theme?: ChartTheme;
  hoverIndex?: number;
  onHoverChange?: (idx: number) => void;
  width?: number;
  height?: number;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = typeof window !== "undefined" ? Math.min(2, window.devicePixelRatio || 1) : 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);
    drawHoursOnContext(ctx, 6, 8, width - 12, height - 10, byHour, theme, 1, hoverIndex);
    ctx.restore();
  }, [byHour, theme, width, height, hoverIndex]);

  const computeIdx = (clientX: number, rect: DOMRect) => {
    const ratio = (clientX - rect.left) / Math.max(1, rect.width);
    return Math.max(0, Math.min(23, Math.floor(ratio * 24)));
  };

  return (
    <canvas
      ref={ref}
      className={className}
      onMouseMove={
        onHoverChange
          ? (e) => {
              onHoverChange(computeIdx(e.clientX, e.currentTarget.getBoundingClientRect()));
            }
          : undefined
      }
      onMouseLeave={onHoverChange ? () => onHoverChange(-1) : undefined}
      onClick={
        onHoverChange
          ? (e) => {
              e.stopPropagation();
              const idx = computeIdx(e.clientX, e.currentTarget.getBoundingClientRect());
              onHoverChange(hoverIndex === idx ? -1 : idx);
            }
          : undefined
      }
    />
  );
}
