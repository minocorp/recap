import {
  buildTimelineView,
  computeHourSummary,
  computeScaleMetaphor,
  formatCompactNumber,
  formatShortDate,
  formatUsd,
  type Locale,
  type RecapData,
  type RecapVisibility,
} from "@minocorp/recap-schema";
import { DARK_CHART_THEME, LIGHT_CHART_THEME, drawHoursOnContext, drawTimelineOnContext } from "./charts";

export type ShareMode = "poster" | "sticker" | "photo";
export type ShareBg = "dark" | "light";
export type StickerInk = "white" | "black";

function drawDefaultAtmosphereBackdrop(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, "#141A24");
  g.addColorStop(0.55, "#232C3A");
  g.addColorStop(1, "#0B0D11");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const rad = ctx.createRadialGradient(W * 0.72, H * 0.28, 10, W * 0.72, H * 0.28, 540);
  rad.addColorStop(0, "rgba(255, 200, 145, 0.34)");
  rad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, W, H);
}

export function renderStoryExportCanvas(
  canvas: HTMLCanvasElement,
  recap: RecapData,
  visibility: RecapVisibility,
  locale: Locale,
  opts: {
    mode: ShareMode;
    bg: ShareBg;
    ink: StickerInk;
    photoImg: HTMLImageElement | null;
  },
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const W = 1080;
  const H = 1920;
  canvas.width = W;
  canvas.height = H;
  ctx.clearRect(0, 0, W, H);

  const isKo = locale === "ko";
  const timeline = buildTimelineView(recap, locale);
  const hourSummary = computeHourSummary(recap.activity.byHour);
  const topModel = recap.breakdown.models[0]?.name ?? "AI";
  const showCost = visibility.showCost && recap.tokens.estimatedApiCostUsd !== undefined;
  const showHours = visibility.showHours && hourSummary !== null;

  let theme = opts.bg === "dark" ? DARK_CHART_THEME : LIGHT_CHART_THEME;

  if (opts.mode === "poster") {
    ctx.fillStyle = opts.bg === "dark" ? "#09090B" : "#FFFFFF";
    ctx.fillRect(0, 0, W, H);
  } else if (opts.mode === "sticker") {
    theme = opts.ink === "white" ? DARK_CHART_THEME : LIGHT_CHART_THEME;
  } else {
    theme = DARK_CHART_THEME;
    if (opts.photoImg) {
      const img = opts.photoImg;
      const ir = img.width / img.height;
      const cr = W / H;
      let sx = 0;
      let sy = 0;
      let sw = img.width;
      let sh = img.height;
      if (ir > cr) {
        sw = img.height * cr;
        sx = (img.width - sw) / 2;
      } else {
        sh = img.width / cr;
        sy = (img.height - sh) / 2;
      }
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
    } else {
      drawDefaultAtmosphereBackdrop(ctx, W, H);
    }
    const scrim = ctx.createLinearGradient(0, 0, 0, H);
    scrim.addColorStop(0, "rgba(0,0,0,0.34)");
    scrim.addColorStop(0.45, "rgba(0,0,0,0.06)");
    scrim.addColorStop(1, "rgba(0,0,0,0.68)");
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, W, H);
  }

  const pad = 88;
  ctx.textBaseline = "top";

  // Top Header (Space-between, zero middle dots)
  ctx.fillStyle = theme.fg;
  ctx.font = '600 34px -apple-system, "SF Pro Display", sans-serif';
  ctx.textAlign = "left";
  ctx.fillText(`@${recap.profile.handle}`, pad, pad);

  ctx.fillStyle = theme.muted;
  ctx.font = '500 30px "SF Mono", ui-monospace, monospace';
  ctx.textAlign = "right";
  ctx.fillText(`RECAP ${recap.year}`, W - pad, pad + 3);
  ctx.textAlign = "left";

  // Hero Metric Block
  const heroY = opts.mode === "poster" ? 260 : 880;
  ctx.fillStyle = theme.fg;
  ctx.font = '700 144px -apple-system, "SF Pro Display", sans-serif';
  ctx.fillText(formatCompactNumber(recap.tokens.total), pad, heroY);

  ctx.fillStyle = theme.muted;
  ctx.font = '500 32px -apple-system, "Apple SD Gothic Neo", sans-serif';
  ctx.fillText(
    isKo ? `${recap.year}년 AI와 오간 토큰` : `Tokens exchanged with AI in ${recap.year}`,
    pad,
    heroY + 164,
  );

  if (showCost) {
    ctx.textAlign = "right";
    ctx.fillStyle = theme.muted;
    ctx.font = '500 26px "SF Mono", ui-monospace, monospace';
    ctx.fillText("API VALUE", W - pad, heroY + 38);
    ctx.fillStyle = theme.fg;
    ctx.font = '600 52px "SF Mono", ui-monospace, monospace';
    ctx.fillText(formatUsd(recap.tokens.estimatedApiCostUsd), W - pad, heroY + 78);
    ctx.textAlign = "left";
  }

  // Main Semantic Color Horizontal Timeline
  const chartY = opts.mode === "poster" ? 640 : 1140;
  const chartH = opts.mode === "poster" ? 600 : 380;
  drawTimelineOnContext(ctx, pad, chartY, W - pad * 2, chartH, timeline, locale, theme, {
    compactLabels: true,
    scale: 2,
  });

  // Agent Legend in Poster mode
  if (opts.mode === "poster" && timeline.legend.length > 0) {
    let lx = pad;
    const ly = 1320;
    for (const item of timeline.legend.slice(0, 4)) {
      const txt = `${item.name}  ${item.share}%`;
      ctx.font = '500 26px -apple-system, "Apple SD Gothic Neo", sans-serif';
      const wTxt = ctx.measureText(txt).width;
      if (lx + wTxt + 50 > W - pad) break;
      ctx.fillStyle = item.color;
      ctx.fillRect(lx, ly + 4, 20, 20);
      ctx.fillStyle = theme.fg;
      ctx.textAlign = "left";
      ctx.fillText(txt, lx + 32, ly);
      lx += wTxt + 68;
    }
  }

  // Bottom 3 aligned stats
  ctx.fillStyle = theme.faint;
  ctx.fillRect(pad, 1590, W - pad * 2, 2);

  const shortModel = topModel.replace(/^Claude\s+/i, "").slice(0, 18);
  const cols = [
    { l: isKo ? "활동일" : "ACTIVE", v: `${recap.activity.activeDays}d` },
    { l: isKo ? "주력 모델" : "TOP MODEL", v: shortModel },
    showHours
      ? { l: isKo ? "피크 시간" : "PEAK HOUR", v: hourSummary!.peakLabel }
      : { l: isKo ? "최장 연속" : "STREAK", v: `${recap.activity.longestStreakDays}d` },
  ];

  cols.forEach((col, i) => {
    ctx.textAlign = i === 2 ? "right" : "left";
    const x = i === 0 ? pad : i === 1 ? pad + 260 : W - pad;
    ctx.fillStyle = theme.muted;
    ctx.font = '500 26px "SF Mono", ui-monospace, monospace';
    ctx.fillText(col.l, x, 1640);
    ctx.fillStyle = theme.fg;
    ctx.font = '600 44px -apple-system, "SF Pro Display", sans-serif';
    ctx.fillText(col.v, x, 1684);
  });
  ctx.textAlign = "left";
}

export function renderFeedFrameCanvas(
  canvas: HTMLCanvasElement,
  frameIndex: 0 | 1 | 2 | 3,
  recap: RecapData,
  visibility: RecapVisibility,
  locale: Locale,
  bg: ShareBg,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const W = 1080;
  const H = 1350;
  canvas.width = W;
  canvas.height = H;
  const isKo = locale === "ko";
  const theme = bg === "dark" ? DARK_CHART_THEME : LIGHT_CHART_THEME;

  ctx.fillStyle = bg === "dark" ? "#09090B" : "#FFFFFF";
  ctx.fillRect(0, 0, W, H);

  const pad = 80;
  ctx.textBaseline = "top";

  // Top Header
  ctx.fillStyle = theme.fg;
  ctx.font = '600 30px -apple-system, "SF Pro Display", sans-serif';
  ctx.textAlign = "left";
  ctx.fillText(`@${recap.profile.handle}`, pad, pad);

  ctx.fillStyle = theme.muted;
  ctx.font = '500 28px "SF Mono", ui-monospace, monospace';
  ctx.textAlign = "right";
  ctx.fillText(`0${frameIndex + 1} / 04`, W - pad, pad + 2);
  ctx.textAlign = "left";

  const timeline = buildTimelineView(recap, locale);
  const hourSummary = computeHourSummary(recap.activity.byHour);

  if (frameIndex === 0) {
    // Scale
    ctx.fillStyle = theme.fg;
    ctx.font = '700 164px -apple-system, "SF Pro Display", sans-serif';
    ctx.fillText(formatCompactNumber(recap.tokens.total), pad, 390);

    ctx.fillStyle = theme.fg;
    ctx.font = '500 40px -apple-system, "Apple SD Gothic Neo", sans-serif';
    ctx.fillText(isKo ? `${recap.year}년 AI와 오간 토큰` : `Tokens with AI in ${recap.year}`, pad, 580);

    ctx.fillStyle = theme.muted;
    ctx.font = '400 32px -apple-system, "Apple SD Gothic Neo", sans-serif';
    ctx.fillText(computeScaleMetaphor(recap.tokens.total, locale), pad, 650);

    ctx.fillStyle = theme.faint;
    ctx.fillRect(pad, 1080, W - pad * 2, 2);

    ctx.fillStyle = theme.muted;
    ctx.font = '500 26px "SF Mono", ui-monospace, monospace';
    ctx.fillText(isKo ? "활동일" : "ACTIVE DAYS", pad, 1124);
    ctx.fillStyle = theme.fg;
    ctx.font = '600 48px "SF Mono", ui-monospace, monospace';
    ctx.fillText(`${recap.activity.activeDays}d`, pad, 1168);

    if (visibility.showCost && recap.tokens.estimatedApiCostUsd !== undefined) {
      ctx.textAlign = "right";
      ctx.fillStyle = theme.muted;
      ctx.font = '500 26px "SF Mono", ui-monospace, monospace';
      ctx.fillText(isKo ? "API 환산" : "API VALUE", W - pad, 1124);
      ctx.fillStyle = theme.fg;
      ctx.font = '600 48px "SF Mono", ui-monospace, monospace';
      ctx.fillText(formatUsd(recap.tokens.estimatedApiCostUsd), W - pad, 1168);
      ctx.textAlign = "left";
    }
  } else if (frameIndex === 1) {
    // Monthly AI Shift
    const topModel = recap.breakdown.models[0]?.name ?? "AI";
    ctx.fillStyle = theme.muted;
    ctx.font = '500 28px -apple-system, "Apple SD Gothic Neo", sans-serif';
    ctx.fillText(isKo ? "에이전트 변화" : "AI Stack Shift", pad, 210);

    ctx.fillStyle = theme.fg;
    ctx.font = '600 58px -apple-system, "SF Pro Display", sans-serif';
    ctx.fillText(topModel, pad, 260);

    drawTimelineOnContext(ctx, pad, 420, W - pad * 2, 540, timeline, locale, theme, {
      compactLabels: true,
      scale: 2,
    });

    let lx = pad;
    const ly = 1090;
    for (const item of timeline.legend.slice(0, 4)) {
      const txt = `${item.name}  ${item.share}%`;
      ctx.font = '500 28px -apple-system, "Apple SD Gothic Neo", sans-serif';
      const wTxt = ctx.measureText(txt).width;
      if (lx + wTxt + 50 > W - pad) break;
      ctx.fillStyle = item.color;
      ctx.fillRect(lx, ly + 4, 22, 22);
      ctx.fillStyle = theme.fg;
      ctx.fillText(txt, lx + 34, ly);
      lx += wTxt + 68;
    }
  } else if (frameIndex === 2) {
    // 24h Rhythm or Peak Day
    if (visibility.showHours && hourSummary && recap.activity.byHour) {
      ctx.fillStyle = theme.muted;
      ctx.font = '500 28px -apple-system, "Apple SD Gothic Neo", sans-serif';
      ctx.fillText(isKo ? "가장 집중한 시간" : "Peak Focus Hour", pad, 210);

      ctx.fillStyle = theme.fg;
      ctx.font = '700 116px "SF Mono", ui-monospace, monospace';
      ctx.fillText(hourSummary.peakLabel, pad, 260);

      drawHoursOnContext(ctx, pad, 480, W - pad * 2, 460, recap.activity.byHour, theme, 2);

      ctx.fillStyle = theme.faint;
      ctx.fillRect(pad, 1060, W - pad * 2, 2);

      hourSummary.quadrants.forEach((q, idx) => {
        const x = pad + idx * 235;
        ctx.fillStyle = theme.muted;
        ctx.font = '500 26px -apple-system, "Apple SD Gothic Neo", sans-serif';
        ctx.fillText(isKo ? q.ko : q.en, x, 1106);
        ctx.fillStyle = theme.fg;
        ctx.font = '600 44px "SF Mono", ui-monospace, monospace';
        ctx.fillText(`${q.pct}%`, x, 1148);
      });
    } else {
      ctx.fillStyle = theme.muted;
      ctx.font = '500 28px -apple-system, "Apple SD Gothic Neo", sans-serif';
      ctx.fillText(isKo ? "최장 연속 기록" : "Longest Streak", pad, 340);

      ctx.fillStyle = theme.fg;
      ctx.font = '700 148px "SF Mono", ui-monospace, monospace';
      ctx.fillText(`${recap.activity.longestStreakDays}d`, pad, 400);

      if (recap.activity.peakDay) {
        ctx.fillStyle = theme.muted;
        ctx.font = '500 32px -apple-system, "Apple SD Gothic Neo", sans-serif';
        ctx.fillText(
          `${isKo ? "피크 데이" : "Peak Day"}  ${formatShortDate(recap.activity.peakDay.date, locale)}  (${formatCompactNumber(recap.activity.peakDay.tokens)})`,
          pad,
          620,
        );
      }
    }
  } else {
    // Observation & Focus Areas
    ctx.fillStyle = theme.muted;
    ctx.font = '500 28px -apple-system, "Apple SD Gothic Neo", sans-serif';
    ctx.fillText(isKo ? "작업 패턴 요약" : "Work Pattern", pad, 220);

    const obs =
      locale === "en" && recap.narrative?.observationEn
        ? recap.narrative.observationEn
        : recap.narrative?.observation ??
          (isKo
            ? `${recap.activity.activeDays}일 동안 ${formatCompactNumber(recap.tokens.total)} 토큰을 주고받았습니다.`
            : `Exchanged ${formatCompactNumber(recap.tokens.total)} tokens across ${recap.activity.activeDays} active days.`);

    // Simple line wrapper for canvas
    ctx.fillStyle = theme.fg;
    ctx.font = '400 44px -apple-system, "Apple SD Gothic Neo", sans-serif';
    const maxW = W - pad * 2;
    const words = obs.split(" ");
    let line = "";
    let y = 300;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, pad, y);
        line = word;
        y += 66;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, pad, y);

    if (visibility.showFocusAreas && recap.breakdown.focusAreas && recap.breakdown.focusAreas.length > 0) {
      ctx.fillStyle = theme.faint;
      ctx.fillRect(pad, 860, W - pad * 2, 2);

      ctx.fillStyle = theme.muted;
      ctx.font = '500 26px -apple-system, "Apple SD Gothic Neo", sans-serif';
      ctx.fillText(isKo ? "주요 작업 영역" : "Primary Focus Areas", pad, 900);

      let fy = 964;
      for (const area of recap.breakdown.focusAreas.slice(0, 3)) {
        ctx.fillStyle = theme.fg;
        ctx.font = '500 34px -apple-system, "Apple SD Gothic Neo", sans-serif';
        ctx.textAlign = "left";
        ctx.fillText(locale === "en" && area.labelEn ? area.labelEn : area.label, pad, fy);
        ctx.fillStyle = theme.muted;
        ctx.font = '500 32px "SF Mono", ui-monospace, monospace';
        ctx.textAlign = "right";
        ctx.fillText(`${area.share}%`, W - pad, fy + 2);
        ctx.textAlign = "left";
        fy += 74;
      }
    }
  }
}
