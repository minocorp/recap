import {
  buildRecapViewModel,
  type Locale,
  type RecapData,
  type RecapVisibility,
} from "@minocorp/recap-schema";
import {
  DARK_CHART_THEME,
  LIGHT_CHART_THEME,
  MONO_FONT_STACK,
  SANS_FONT_STACK,
  drawHoursOnContext,
  drawTimelineOnContext,
} from "./charts";

export type ShareMode = "poster" | "sticker" | "photo";
export type ShareBg = "dark" | "light";
export type StickerInk = "white" | "black";
export type ShareRatio = "story" | "wide";
export type ShareSlideKind = "summary" | "scale" | "timeline" | "hours" | "focus";
export type PhotoAlign = "bottom" | "top";

export interface ShareRenderOptions {
  ratio: ShareRatio;
  slide: ShareSlideKind;
  mode: ShareMode;
  bg: ShareBg;
  ink: StickerInk;
  photoAlign: PhotoAlign;
  photoImg: HTMLImageElement | null;
  showHandle: boolean;
  showWatermark: boolean;
}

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

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxW: number,
  lineHeight: number,
  maxLines = 6,
) {
  const chars = text.split("");
  let line = "";
  let lineCount = 0;
  let curY = y;

  for (const ch of chars) {
    const test = line + ch;
    if (ctx.measureText(test).width > maxW && line) {
      lineCount += 1;
      if (lineCount >= maxLines) {
        ctx.fillText(`${line.trimEnd()}…`, x, curY);
        return curY + lineHeight;
      }
      ctx.fillText(line.trimEnd(), x, curY);
      line = ch === " " ? "" : ch;
      curY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line.trim()) {
    ctx.fillText(line.trim(), x, curY);
    curY += lineHeight;
  }
  return curY;
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  opts: ShareRenderOptions,
) {
  if (opts.mode === "poster") {
    ctx.fillStyle = opts.bg === "dark" ? "#09090B" : "#FFFFFF";
    ctx.fillRect(0, 0, W, H);
    return opts.bg === "dark" ? DARK_CHART_THEME : LIGHT_CHART_THEME;
  }
  if (opts.mode === "sticker") {
    return opts.ink === "white" ? DARK_CHART_THEME : LIGHT_CHART_THEME;
  }
  // Photo overlay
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
  if (opts.photoAlign === "top") {
    scrim.addColorStop(0, "rgba(0,0,0,0.72)");
    scrim.addColorStop(0.55, "rgba(0,0,0,0.14)");
    scrim.addColorStop(1, "rgba(0,0,0,0.42)");
  } else {
    scrim.addColorStop(0, "rgba(0,0,0,0.34)");
    scrim.addColorStop(0.42, "rgba(0,0,0,0.08)");
    scrim.addColorStop(1, "rgba(0,0,0,0.74)");
  }
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, W, H);
  return DARK_CHART_THEME;
}

export function renderShareCanvas(
  canvas: HTMLCanvasElement,
  recap: RecapData,
  visibility: RecapVisibility,
  locale: Locale,
  opts: ShareRenderOptions,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const isWide = opts.ratio === "wide";
  const W = isWide ? 1600 : 1080;
  const H = isWide ? 900 : 1920;
  canvas.width = W;
  canvas.height = H;
  ctx.clearRect(0, 0, W, H);

  const vm = buildRecapViewModel(recap, locale, visibility);
  const isKo = locale === "ko";
  const theme = drawBackdrop(ctx, W, H, opts);

  const pad = isWide ? 84 : 88;
  ctx.textBaseline = "top";

  // Top Header
  if (opts.showHandle) {
    ctx.fillStyle = theme.fg;
    ctx.font = `600 ${isWide ? 30 : 34}px ${SANS_FONT_STACK}`;
    ctx.textAlign = "left";
    ctx.fillText(`@${vm.handle}`, pad, pad);
  }

  ctx.fillStyle = theme.muted;
  ctx.font = `500 ${isWide ? 26 : 30}px ${MONO_FONT_STACK}`;
  ctx.textAlign = "right";
  ctx.fillText(`RECAP ${vm.year}`, W - pad, pad + 3);
  ctx.textAlign = "left";

  if (isWide) {
    // 16:9 Wide Card (X / Slack / Discord)
    ctx.fillStyle = theme.fg;
    ctx.font = `700 132px ${SANS_FONT_STACK}`;
    ctx.fillText(vm.totalTokensCompact, pad, 210);

    ctx.fillStyle = theme.muted;
    ctx.font = `500 28px ${SANS_FONT_STACK}`;
    ctx.fillText(
      isKo ? `${vm.year}년 AI와 오간 토큰` : `Tokens exchanged with AI in ${vm.year}`,
      pad,
      362,
    );

    ctx.fillStyle = theme.muted;
    ctx.font = `400 24px ${SANS_FONT_STACK}`;
    ctx.fillText(vm.dateSpan, pad, 412);

    drawTimelineOnContext(ctx, 820, 210, W - 820 - pad, 340, vm.timeline, locale, theme, {
      compactLabels: true,
      scale: 1.5,
    });

    // Legend under chart
    let lx = 820;
    const ly = 576;
    for (const item of vm.timeline.legend.slice(0, 3)) {
      const txt = `${item.name} ${item.share}%`;
      ctx.font = `500 21px ${SANS_FONT_STACK}`;
      const wTxt = ctx.measureText(txt).width;
      if (lx + wTxt + 40 > W - pad) break;
      ctx.fillStyle = item.color;
      ctx.fillRect(lx, ly + 4, 15, 15);
      ctx.fillStyle = theme.fg;
      ctx.fillText(txt, lx + 24, ly);
      lx += wTxt + 48;
    }

    // Bottom 4-col bar
    ctx.fillStyle = theme.faint;
    ctx.fillRect(pad, 676, W - pad * 2, 2);

    const cols = [
      { l: isKo ? "활동일" : "ACTIVE DAYS", v: `${recap.activity.activeDays}d` },
      ...(vm.showCost ? [{ l: isKo ? "API 환산" : "API VALUE", v: vm.apiValueFormatted }] : []),
      { l: isKo ? "주력 모델" : "TOP MODEL", v: vm.topModelShortName },
      vm.showHours && vm.hourSummary
        ? { l: isKo ? "피크 시간" : "PEAK HOUR", v: vm.hourSummary.peakLabel }
        : { l: isKo ? "최장 연속" : "STREAK", v: `${recap.activity.longestStreakDays}d` },
    ];

    const colSpan = (W - pad * 2) / cols.length;
    cols.forEach((col, i) => {
      const isLast = i === cols.length - 1;
      ctx.textAlign = isLast ? "right" : "left";
      const x = isLast ? W - pad : pad + i * colSpan;
      ctx.fillStyle = theme.muted;
      ctx.font = `500 21px ${MONO_FONT_STACK}`;
      ctx.fillText(col.l, x, 712);
      ctx.fillStyle = theme.fg;
      ctx.font = `600 38px ${SANS_FONT_STACK}`;
      ctx.fillText(col.v, x, 748);
    });
    ctx.textAlign = "left";

    if (opts.showWatermark) {
      ctx.fillStyle = theme.muted;
      ctx.globalAlpha = 0.55;
      ctx.font = `500 20px ${MONO_FONT_STACK}`;
      ctx.textAlign = "right";
      ctx.fillText("recap.minocorp.io", W - pad, H - 52);
      ctx.globalAlpha = 1;
      ctx.textAlign = "left";
    }
    return;
  }

  // 9:16 Story Card (1080x1920)
  const slide = opts.mode === "poster" ? opts.slide : "summary";

  if (slide === "scale") {
    ctx.fillStyle = theme.muted;
    ctx.font = `500 30px ${SANS_FONT_STACK}`;
    ctx.fillText(vm.dateSpan, pad, 260);

    ctx.fillStyle = theme.fg;
    ctx.font = `700 180px ${SANS_FONT_STACK}`;
    ctx.fillText(vm.totalTokensCompact, pad, 620);

    ctx.fillStyle = theme.fg;
    ctx.font = `500 40px ${SANS_FONT_STACK}`;
    ctx.fillText(isKo ? `${vm.year}년 AI와 오간 토큰` : `Tokens with AI in ${vm.year}`, pad, 830);

    ctx.fillStyle = theme.muted;
    ctx.font = `400 34px ${SANS_FONT_STACK}`;
    drawWrappedText(ctx, vm.metaphor, pad, 910, W - pad * 2, 52, 3);

    ctx.fillStyle = theme.faint;
    ctx.fillRect(pad, 1520, W - pad * 2, 2);

    ctx.fillStyle = theme.muted;
    ctx.font = `500 28px ${MONO_FONT_STACK}`;
    ctx.fillText(isKo ? "활동일" : "ACTIVE DAYS", pad, 1568);
    ctx.fillStyle = theme.fg;
    ctx.font = `600 54px ${MONO_FONT_STACK}`;
    ctx.fillText(`${recap.activity.activeDays}d`, pad, 1614);

    if (vm.showCost) {
      ctx.textAlign = "right";
      ctx.fillStyle = theme.muted;
      ctx.font = `500 28px ${MONO_FONT_STACK}`;
      ctx.fillText(isKo ? "API 환산" : "API VALUE", W - pad, 1568);
      ctx.fillStyle = theme.fg;
      ctx.font = `600 54px ${MONO_FONT_STACK}`;
      ctx.fillText(vm.apiValueFormatted, W - pad, 1614);
      ctx.textAlign = "left";
    }
  } else if (slide === "hours" && vm.showHours && vm.hourSummary && recap.activity.byHour) {
    ctx.fillStyle = theme.muted;
    ctx.font = `500 30px ${SANS_FONT_STACK}`;
    ctx.fillText(isKo ? "가장 집중한 시간" : "Peak focus hour", pad, 260);

    ctx.fillStyle = theme.fg;
    ctx.font = `700 144px ${MONO_FONT_STACK}`;
    ctx.fillText(vm.hourSummary.peakLabel, pad, 320);

    ctx.fillStyle = "#E07A5F";
    ctx.font = `600 40px ${SANS_FONT_STACK}`;
    ctx.fillText(isKo ? vm.hourSummary.peakPeriodKo : vm.hourSummary.peakPeriodEn, pad, 492);

    drawHoursOnContext(ctx, pad, 740, W - pad * 2, 540, recap.activity.byHour, theme, 2);

    ctx.fillStyle = theme.faint;
    ctx.fillRect(pad, 1520, W - pad * 2, 2);

    vm.hourSummary.quadrants.forEach((q, idx) => {
      const x = pad + idx * 230;
      ctx.fillStyle = theme.muted;
      ctx.font = `500 28px ${SANS_FONT_STACK}`;
      ctx.fillText(isKo ? q.ko : q.en, x, 1568);
      ctx.fillStyle = theme.fg;
      ctx.font = `600 46px ${MONO_FONT_STACK}`;
      ctx.fillText(`${q.pct}%`, x, 1616);
    });
  } else if (slide === "focus") {
    ctx.fillStyle = theme.muted;
    ctx.font = `500 30px ${SANS_FONT_STACK}`;
    ctx.fillText(isKo ? "작업 패턴 요약" : "Work pattern", pad, 260);

    ctx.fillStyle = theme.fg;
    ctx.font = `400 50px ${SANS_FONT_STACK}`;
    drawWrappedText(ctx, vm.observation, pad, 340, W - pad * 2, 76, 6);

    if (vm.showFocusAreas) {
      ctx.fillStyle = theme.faint;
      ctx.fillRect(pad, 1140, W - pad * 2, 2);
      ctx.fillStyle = theme.muted;
      ctx.font = `500 28px ${SANS_FONT_STACK}`;
      ctx.fillText(isKo ? "주요 작업 영역" : "Primary focus areas", pad, 1190);

      let fy = 1270;
      for (const area of vm.focusAreas.slice(0, 4)) {
        ctx.fillStyle = theme.fg;
        ctx.font = `500 34px ${SANS_FONT_STACK}`;
        ctx.textAlign = "left";
        ctx.fillText(area.label, pad, fy);
        ctx.fillStyle = theme.muted;
        ctx.font = `500 32px ${MONO_FONT_STACK}`;
        ctx.textAlign = "right";
        ctx.fillText(`${area.share}%`, W - pad, fy + 2);
        ctx.textAlign = "left";

        ctx.fillStyle = theme.faint;
        ctx.fillRect(pad, fy + 52, W - pad * 2, 12);
        ctx.fillStyle = theme.fg;
        ctx.fillRect(pad, fy + 52, ((W - pad * 2) * Math.min(100, area.share)) / 100, 12);
        fy += 112;
      }
    }
  } else {
    // Summary or Timeline Poster / Sticker / Photo Overlay
    const isTopAlignedPhoto = opts.mode === "photo" && opts.photoAlign === "top";
    const heroY = opts.mode === "poster" ? 260 : isTopAlignedPhoto ? 220 : 850;
    ctx.fillStyle = theme.fg;
    ctx.font = `700 144px ${SANS_FONT_STACK}`;
    ctx.fillText(vm.totalTokensCompact, pad, heroY);

    ctx.fillStyle = theme.muted;
    ctx.font = `500 32px ${SANS_FONT_STACK}`;
    ctx.fillText(
      isKo ? `${vm.year}년 AI와 오간 토큰` : `Tokens exchanged with AI in ${vm.year}`,
      pad,
      heroY + 164,
    );

    if (vm.showCost) {
      ctx.textAlign = "right";
      ctx.fillStyle = theme.muted;
      ctx.font = `500 26px ${MONO_FONT_STACK}`;
      ctx.fillText("API VALUE", W - pad, heroY + 38);
      ctx.fillStyle = theme.fg;
      ctx.font = `600 52px ${MONO_FONT_STACK}`;
      ctx.fillText(vm.apiValueFormatted, W - pad, heroY + 78);
      ctx.textAlign = "left";
    }

    const chartY = opts.mode === "poster" ? 640 : isTopAlignedPhoto ? 490 : 1120;
    const chartH = opts.mode === "poster" ? 600 : 380;
    drawTimelineOnContext(ctx, pad, chartY, W - pad * 2, chartH, vm.timeline, locale, theme, {
      compactLabels: true,
      scale: 2,
    });

    if (opts.mode === "poster" && vm.timeline.legend.length > 0) {
      let lx = pad;
      const ly = 1320;
      for (const item of vm.timeline.legend.slice(0, 4)) {
        const txt = `${item.name}  ${item.share}%`;
        ctx.font = `500 26px ${SANS_FONT_STACK}`;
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

    const statsY = isTopAlignedPhoto ? 960 : 1580;
    ctx.fillStyle = theme.faint;
    ctx.fillRect(pad, statsY, W - pad * 2, 2);

    const cols = [
      { l: isKo ? "활동일" : "ACTIVE", v: `${recap.activity.activeDays}d` },
      { l: isKo ? "주력 모델" : "TOP MODEL", v: vm.topModelShortName },
      vm.showHours && vm.hourSummary
        ? { l: isKo ? "피크 시간" : "PEAK HOUR", v: vm.hourSummary.peakLabel }
        : { l: isKo ? "최장 연속" : "STREAK", v: `${recap.activity.longestStreakDays}d` },
    ];

    cols.forEach((col, i) => {
      ctx.textAlign = i === 2 ? "right" : "left";
      const x = i === 0 ? pad : i === 1 ? pad + 260 : W - pad;
      ctx.fillStyle = theme.muted;
      ctx.font = `500 26px ${MONO_FONT_STACK}`;
      ctx.fillText(col.l, x, statsY + 46);
      ctx.fillStyle = theme.fg;
      ctx.font = `600 44px ${SANS_FONT_STACK}`;
      ctx.fillText(col.v, x, statsY + 90);
    });
    ctx.textAlign = "left";
  }

  if (opts.showWatermark) {
    ctx.fillStyle = theme.muted;
    ctx.globalAlpha = 0.52;
    ctx.font = `500 24px ${MONO_FONT_STACK}`;
    ctx.textAlign = "center";
    ctx.fillText("recap.minocorp.io", W / 2, H - 72);
    ctx.globalAlpha = 1;
    ctx.textAlign = "left";
  }
}
