"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  buildTimelineView,
  computeCacheHitPct,
  computeHourSummary,
  computeScaleMetaphor,
  formatCompactNumber,
  formatDateSpan,
  formatShortDate,
  formatUsd,
  rollupModels,
  type Locale,
  type RecapData,
  type RecapVisibility,
} from "@minocorp/recap-schema";
import { DARK_CHART_THEME, HoursCanvas, LIGHT_CHART_THEME, TimelineCanvas } from "./charts";
import {
  renderFeedFrameCanvas,
  renderStoryExportCanvas,
  type ShareBg,
  type ShareMode,
  type StickerInk,
} from "./share-renderer";
import { UI_COPY } from "@/lib/i18n";

type ViewMode = "story" | "report" | "share";

interface RecapExperienceProps {
  recap: RecapData;
  shareUrl?: string;
  demoMode?: "sparse" | "typical" | "heavy";
}

function FeedPreviewCard({
  frameIndex,
  recap,
  visibility,
  locale,
  bg,
  downloadLabel,
}: {
  frameIndex: 0 | 1 | 2 | 3;
  recap: RecapData;
  visibility: RecapVisibility;
  locale: Locale;
  bg: ShareBg;
  downloadLabel: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    renderFeedFrameCanvas(ref.current, frameIndex, recap, visibility, locale, bg);
  }, [frameIndex, recap, visibility, locale, bg]);

  const onSave = () => {
    if (!ref.current) return;
    const link = document.createElement("a");
    link.download = `recap-${recap.year}-${recap.profile.handle}-feed-0${frameIndex + 1}.png`;
    link.href = ref.current.toDataURL("image/png");
    link.click();
  };

  return (
    <div className="shrink-0 w-[236px] space-y-2">
      <div className="aspect-[4/5] w-full rounded-xl border border-white/15 overflow-hidden">
        <canvas ref={ref} className="w-full h-full block" />
      </div>
      <div className="flex items-center justify-between text-xs text-white/50 px-0.5">
        <span className="font-mono-tabular">0{frameIndex + 1} / 04</span>
        <button
          type="button"
          onClick={onSave}
          className="text-white/80 hover:text-white cursor-pointer bg-transparent border-0 p-0 underline underline-offset-4"
        >
          {downloadLabel}
        </button>
      </div>
    </div>
  );
}

export function RecapExperience({ recap, shareUrl, demoMode }: RecapExperienceProps) {
  const [view, setView] = useState<ViewMode>("story");
  const [locale, setLocale] = useState<Locale>(recap.locale ?? "ko");
  const [storyTheme, setStoryTheme] = useState<"dark" | "light">("dark");
  const [storyIdx, setStoryIdx] = useState(0);
  const [hoverIdx, setHoverIdx] = useState(-1);
  const [visibility, setVisibility] = useState<RecapVisibility>(recap.visibility);

  // Share studio state
  const [shareMode, setShareMode] = useState<ShareMode>("poster");
  const [shareBg, setShareBg] = useState<ShareBg>("dark");
  const [stickerInk, setStickerInk] = useState<StickerInk>("white");
  const [photoImg, setPhotoImg] = useState<HTMLImageElement | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const exportCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const t = UI_COPY[locale];
  const timeline = useMemo(() => buildTimelineView(recap, locale), [recap, locale]);
  const hourSummary = useMemo(() => computeHourSummary(recap.activity.byHour), [recap.activity.byHour]);
  const rolledModels = useMemo(() => rollupModels(recap.breakdown.models, 3, locale), [recap.breakdown.models, locale]);
  const cacheHitPct = useMemo(() => computeCacheHitPct(recap.tokens), [recap.tokens]);
  const metaphor = useMemo(() => computeScaleMetaphor(recap.tokens.total, locale), [recap.tokens.total, locale]);
  const dateSpan = useMemo(() => formatDateSpan(recap, locale), [recap, locale]);

  const hasCost = visibility.showCost && recap.tokens.estimatedApiCostUsd !== undefined;
  const hasHours = visibility.showHours && hourSummary !== null && Boolean(recap.activity.byHour);
  const hasFocus = visibility.showFocusAreas && Boolean(recap.breakdown.focusAreas?.length);

  const slides = useMemo(() => {
    const isKo = locale === "ko";
    const list: Array<{ id: string; title: string }> = [
      { id: "scale", title: isKo ? "올해 얼마나 썼나" : "How much did you use?" },
      {
        id: "timeline",
        title:
          timeline.mode === "daily"
            ? isKo
              ? `${timeline.spanDays}일간의 기록`
              : `Your ${timeline.spanDays}-day sprint`
            : isKo
              ? "1년 동안 어떤 AI를 썼나"
              : "How your AI stack shifted",
      },
    ];
    if (hasHours) {
      list.push({ id: "hours", title: isKo ? "하루 중 언제 집중했나" : "When you focused most" });
    }
    list.push({
      id: "focus",
      title: hasFocus
        ? isKo
          ? "무엇을 주로 했나"
          : "What you focused on"
        : isKo
          ? "작업 패턴 요약"
          : "Work pattern",
    });
    list.push({ id: "summary", title: isKo ? "한 장으로 요약" : "Summary card" });
    return list;
  }, [locale, timeline.mode, timeline.spanDays, hasHours, hasFocus]);

  const safeStoryIdx = storyIdx >= slides.length ? 0 : storyIdx;
  const activeSlide = slides[safeStoryIdx] ?? slides[0]!;

  useEffect(() => {
    if (view !== "story") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        setStoryIdx((i) => (i + 1) % slides.length);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setStoryIdx((i) => (i - 1 + slides.length) % slides.length);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [view, slides.length]);

  useEffect(() => {
    if (view !== "share" || !exportCanvasRef.current) return;
    renderStoryExportCanvas(exportCanvasRef.current, recap, visibility, locale, {
      mode: shareMode,
      bg: shareBg,
      ink: stickerInk,
      photoImg,
    });
  }, [view, recap, visibility, locale, shareMode, shareBg, stickerInk, photoImg]);

  const triggerToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2000);
  };

  const handleDownloadStory = () => {
    if (!exportCanvasRef.current) return;
    const a = document.createElement("a");
    a.download = `recap-${recap.year}-${recap.profile.handle}-${shareMode}.png`;
    a.href = exportCanvasRef.current.toDataURL("image/png");
    a.click();
    triggerToast(t.downloadedPng);
  };

  const handleCopyLink = () => {
    const target = shareUrl || (typeof window !== "undefined" ? window.location.href : "");
    if (target) {
      navigator.clipboard?.writeText(target).catch(() => {});
      triggerToast(t.copiedLink);
    }
  };

  const handlePhotoSelect = (file: File | undefined) => {
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      setPhotoImg(img);
      setShareMode("photo");
    };
    img.src = URL.createObjectURL(file);
  };

  const stageTheme = storyTheme === "dark" ? DARK_CHART_THEME : LIGHT_CHART_THEME;
  const stageBg = storyTheme === "dark" ? "#09090B" : "#FFFFFF";
  const topModel = recap.breakdown.models[0];
  const observationText =
    locale === "en" && recap.narrative?.observationEn
      ? recap.narrative.observationEn
      : recap.narrative?.observation ??
        (locale === "ko"
          ? `${recap.activity.activeDays}일 동안 ${formatCompactNumber(recap.tokens.total)} 토큰을 주고받았습니다.`
          : `Exchanged ${formatCompactNumber(recap.tokens.total)} tokens across ${recap.activity.activeDays} active days.`);

  const hoveredBucket = hoverIdx >= 0 ? timeline.buckets[hoverIdx] : undefined;

  return (
    <div className="min-h-screen bg-[#09090B] text-white">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 bg-[#09090B]/92 backdrop-blur border-b border-white/10">
        <div className="max-w-6xl mx-auto px-5 py-3 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-6">
            <Link href="/" className="text-sm font-semibold tracking-tight text-white hover:opacity-80">
              Recap
            </Link>
            <nav className="flex items-center gap-1">
              {(["story", "report", "share"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setView(m)}
                  className={`px-2.5 py-1.5 rounded border-0 cursor-pointer transition-colors ${
                    view === m ? "bg-white text-black font-medium" : "bg-transparent text-white/60 hover:text-white"
                  }`}
                >
                  {m === "story" ? t.navStory : m === "report" ? t.navReport : t.navShare}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {demoMode && (
              <div className="flex items-center rounded-md border border-white/15 p-0.5 bg-white/[0.03]">
                {(["sparse", "typical", "heavy"] as const).map((p) => (
                  <Link
                    key={p}
                    href={`/demo/${p}`}
                    className={`px-2.5 py-1 rounded text-xs transition-colors ${
                      demoMode === p ? "bg-white text-black font-medium" : "text-white/60 hover:text-white"
                    }`}
                  >
                    {p === "sparse" ? "Sparse (14d)" : p === "typical" ? "Typical (248d)" : "Heavy (2.4B)"}
                  </Link>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => setLocale((l) => (l === "ko" ? "en" : "ko"))}
              className="px-2.5 py-1.5 rounded border border-white/15 bg-transparent text-white/80 hover:border-white/40 cursor-pointer font-mono-tabular text-xs"
            >
              {locale.toUpperCase()}
            </button>
          </div>
        </div>
      </header>

      {/* Visibility Controls Strip */}
      <div className="border-b border-white/10 bg-white/[0.02]">
        <div className="max-w-6xl mx-auto px-5 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-5">
            <span className="text-white/45">{t.visibility}</span>
            {recap.tokens.estimatedApiCostUsd !== undefined && (
              <label className="inline-flex items-center gap-2 cursor-pointer text-white/80">
                <input
                  type="checkbox"
                  checked={visibility.showCost}
                  onChange={(e) => setVisibility((v) => ({ ...v, showCost: e.target.checked }))}
                  className="accent-white"
                />
                <span>{t.visCost}</span>
              </label>
            )}
            {Boolean(recap.breakdown.focusAreas?.length) && (
              <label className="inline-flex items-center gap-2 cursor-pointer text-white/80">
                <input
                  type="checkbox"
                  checked={visibility.showFocusAreas}
                  onChange={(e) => setVisibility((v) => ({ ...v, showFocusAreas: e.target.checked }))}
                  className="accent-white"
                />
                <span>{t.visFocus}</span>
              </label>
            )}
            {hourSummary && (
              <label className="inline-flex items-center gap-2 cursor-pointer text-white/80">
                <input
                  type="checkbox"
                  checked={visibility.showHours}
                  onChange={(e) => setVisibility((v) => ({ ...v, showHours: e.target.checked }))}
                  className="accent-white"
                />
                <span>{t.visHours}</span>
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-white/60">
            {timeline.legend.map((item) => (
              <span key={item.name} className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-xs inline-block" style={{ backgroundColor: item.color }} />
                <span>{item.name}</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* ==================== STORY VIEW ==================== */}
      {view === "story" && (
        <section className="max-w-6xl mx-auto px-5 py-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            {/* 9:16 Stage */}
            <div className="lg:col-span-6 flex flex-col items-center">
              <div
                className="aspect-[9/16] w-full max-w-[390px] rounded-2xl border relative overflow-hidden flex flex-col justify-between select-none transition-colors"
                style={{
                  backgroundColor: stageBg,
                  color: stageTheme.fg,
                  borderColor: stageTheme.faint,
                }}
              >
                {/* Progress + Meta Header (zero middle dots) */}
                <div className="px-6 pt-5 z-20 space-y-3.5">
                  <div className="flex gap-1.5">
                    {slides.map((s, idx) => (
                      <div
                        key={s.id}
                        className="flex-1 h-[2px]"
                        style={{
                          backgroundColor: idx <= safeStoryIdx ? stageTheme.fg : stageTheme.faint,
                          opacity: idx < safeStoryIdx ? 0.45 : 1,
                        }}
                      />
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium opacity-80">@{recap.profile.handle}</span>
                    <div className="flex items-center gap-3 font-mono-tabular opacity-50">
                      <span>{recap.year}</span>
                      <span>
                        {safeStoryIdx + 1}/{slides.length}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Slide Body */}
                <div className="flex-1 px-6 py-5 flex flex-col justify-between relative z-10">
                  {activeSlide.id === "scale" && (
                    <div className="flex flex-col justify-between h-full py-4">
                      <div className="text-xs" style={{ color: stageTheme.muted }}>
                        {dateSpan}
                      </div>

                      <div className="my-auto space-y-3">
                        <div className="font-semibold tracking-tight tabular-nums leading-none text-[68px]">
                          {formatCompactNumber(recap.tokens.total)}
                        </div>
                        <div className="text-sm font-medium">{t.tokensWithAi}</div>
                        <p className="text-sm leading-relaxed" style={{ color: stageTheme.muted }}>
                          {metaphor}
                        </p>
                      </div>

                      <div
                        className={`grid ${hasCost ? "grid-cols-2" : "grid-cols-1"} gap-4 pt-5`}
                        style={{ borderTop: `1px solid ${stageTheme.faint}` }}
                      >
                        <div>
                          <div className="text-xs" style={{ color: stageTheme.muted }}>
                            {t.activeDays}
                          </div>
                          <div className="font-mono-tabular text-xl font-medium mt-1">
                            {recap.activity.activeDays}
                            <span className="text-xs ml-1" style={{ color: stageTheme.muted }}>
                              / {timeline.spanDays}
                            </span>
                          </div>
                        </div>
                        {hasCost && (
                          <div className="text-right">
                            <div className="text-xs" style={{ color: stageTheme.muted }}>
                              {t.apiValue}
                            </div>
                            <div className="font-mono-tabular text-xl font-medium mt-1">
                              {formatUsd(recap.tokens.estimatedApiCostUsd)}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {activeSlide.id === "timeline" && (
                    <div className="flex flex-col justify-between h-full py-2">
                      <div>
                        <div className="text-xs" style={{ color: stageTheme.muted }}>
                          {timeline.mode === "daily"
                            ? t.zoomedSpanLabel
                            : timeline.legend.length > 1
                              ? t.monthlyShiftLabel
                              : t.monthlyVolumeLabel}
                        </div>
                        <div className="text-2xl font-semibold tracking-tight mt-1.5">
                          {topModel?.name ?? "AI"}
                        </div>
                        {topModel && (
                          <div className="text-xs mt-1" style={{ color: stageTheme.muted }}>
                            {t.primaryModelSub(Math.round(topModel.share))}
                          </div>
                        )}
                      </div>

                      <div className="my-auto py-2">
                        <TimelineCanvas
                          timeline={timeline}
                          locale={locale}
                          theme={stageTheme}
                          compactLabels
                          width={560}
                          height={260}
                          className="w-full h-48"
                        />
                      </div>

                      <div className="space-y-2.5 pt-3" style={{ borderTop: `1px solid ${stageTheme.faint}` }}>
                        {timeline.legend.map((item) => (
                          <div key={item.name} className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2.5">
                              <span className="w-2.5 h-2.5 rounded-xs inline-block" style={{ backgroundColor: item.color }} />
                              <span className="font-medium">{item.name}</span>
                            </div>
                            <div className="flex items-center gap-4 font-mono-tabular">
                              <span style={{ color: stageTheme.muted }}>{formatCompactNumber(item.tokens)}</span>
                              <span className="w-9 text-right">{item.share}%</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeSlide.id === "hours" && hourSummary && recap.activity.byHour && (
                    <div className="flex flex-col justify-between h-full py-3">
                      <div>
                        <div className="text-xs" style={{ color: stageTheme.muted }}>
                          {t.peakHour}
                        </div>
                        <div className="flex items-baseline gap-3 mt-1.5">
                          <span className="font-semibold tracking-tight tabular-nums leading-none text-[60px]">
                            {hourSummary.peakLabel}
                          </span>
                          <span className="text-sm font-medium text-[#E07A5F]">
                            {locale === "ko" ? hourSummary.peakPeriodKo : hourSummary.peakPeriodEn}
                          </span>
                        </div>
                      </div>

                      <div className="my-auto py-2">
                        <HoursCanvas
                          byHour={recap.activity.byHour}
                          theme={stageTheme}
                          width={560}
                          height={210}
                          className="w-full h-40"
                        />
                      </div>

                      <div className="grid grid-cols-4 gap-2 pt-4" style={{ borderTop: `1px solid ${stageTheme.faint}` }}>
                        {hourSummary.quadrants.map((q) => (
                          <div key={q.key}>
                            <div className="text-xs" style={{ color: stageTheme.muted }}>
                              {locale === "ko" ? q.ko : q.en}
                            </div>
                            <div className="font-mono-tabular text-sm font-medium mt-1">{q.pct}%</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeSlide.id === "focus" && (
                    <div className="flex flex-col justify-between h-full py-4">
                      <div className="space-y-4">
                        <div className="text-xs" style={{ color: stageTheme.muted }}>
                          {t.workPattern}
                        </div>
                        <p className="text-xl leading-relaxed font-normal">{observationText}</p>
                      </div>

                      {hasFocus && recap.breakdown.focusAreas ? (
                        <div className="space-y-3.5 pt-5" style={{ borderTop: `1px solid ${stageTheme.faint}` }}>
                          <div className="text-xs" style={{ color: stageTheme.muted }}>
                            {t.focusAreas}
                          </div>
                          {recap.breakdown.focusAreas.slice(0, 4).map((area) => (
                            <div key={area.label} className="space-y-1.5">
                              <div className="flex justify-between gap-3 text-xs">
                                <span className="truncate font-medium">
                                  {locale === "en" && area.labelEn ? area.labelEn : area.label}
                                </span>
                                <span className="font-mono-tabular shrink-0" style={{ color: stageTheme.muted }}>
                                  {Math.round(area.share)}%
                                </span>
                              </div>
                              <div
                                className="h-1.5 w-full rounded-full overflow-hidden"
                                style={{ backgroundColor: stageTheme.barEmpty }}
                              >
                                <div
                                  className="h-full rounded-full"
                                  style={{ width: `${area.share}%`, backgroundColor: stageTheme.fg, opacity: 0.8 }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-4 pt-5" style={{ borderTop: `1px solid ${stageTheme.faint}` }}>
                          <div>
                            <div className="text-xs" style={{ color: stageTheme.muted }}>
                              {t.sessions}
                            </div>
                            <div className="font-mono-tabular text-xl font-medium mt-1">
                              {recap.activity.totalSessions.toLocaleString("en-US")}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-xs" style={{ color: stageTheme.muted }}>
                              {t.longestStreak}
                            </div>
                            <div className="font-mono-tabular text-xl font-medium mt-1">
                              {recap.activity.longestStreakDays}d
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {activeSlide.id === "summary" && (
                    <div className="flex flex-col justify-between h-full py-1">
                      <div className="flex items-end justify-between">
                        <div>
                          <div className="font-semibold tracking-tight tabular-nums leading-none text-[46px]">
                            {formatCompactNumber(recap.tokens.total)}
                          </div>
                          <div className="text-xs mt-1.5" style={{ color: stageTheme.muted }}>
                            {t.totalTokens}
                          </div>
                        </div>
                        {hasCost && (
                          <div className="text-right">
                            <div className="font-mono-tabular text-lg font-medium">
                              {formatUsd(recap.tokens.estimatedApiCostUsd)}
                            </div>
                            <div className="text-xs mt-0.5" style={{ color: stageTheme.muted }}>
                              {t.apiValue}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="my-auto py-3">
                        <TimelineCanvas
                          timeline={timeline}
                          locale={locale}
                          theme={stageTheme}
                          compactLabels
                          width={560}
                          height={220}
                          className="w-full h-44"
                        />
                      </div>

                      <div className="space-y-4 z-30">
                        <div
                          className="grid grid-cols-3 gap-2 pt-4 text-xs"
                          style={{ borderTop: `1px solid ${stageTheme.faint}` }}
                        >
                          <div>
                            <div style={{ color: stageTheme.muted }}>{t.activeDays}</div>
                            <div className="font-mono-tabular text-sm font-medium mt-0.5">
                              {recap.activity.activeDays}d
                            </div>
                          </div>
                          <div>
                            <div style={{ color: stageTheme.muted }}>{t.topModel}</div>
                            <div className="font-medium mt-0.5 truncate">
                              {(topModel?.name ?? "AI").replace(/^Claude\s+/i, "")}
                            </div>
                          </div>
                          <div className="text-right">
                            <div style={{ color: stageTheme.muted }}>
                              {hasHours ? t.peakHour : t.longestStreak}
                            </div>
                            <div className="font-mono-tabular text-sm font-medium mt-0.5">
                              {hasHours ? hourSummary!.peakLabel : `${recap.activity.longestStreakDays}d`}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setView("share");
                          }}
                          className="w-full py-3 rounded font-medium text-xs border-0 cursor-pointer"
                          style={{ backgroundColor: stageTheme.fg, color: stageBg }}
                        >
                          {t.exportCta}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Invisible Tap Zones */}
                <button
                  type="button"
                  aria-label="Previous slide"
                  onClick={() => setStoryIdx((i) => (i - 1 + slides.length) % slides.length)}
                  className="absolute inset-y-20 left-0 w-1/3 z-20 bg-transparent border-0 cursor-pointer"
                />
                <button
                  type="button"
                  aria-label="Next slide"
                  onClick={() => setStoryIdx((i) => (i + 1) % slides.length)}
                  className="absolute inset-y-20 right-0 w-2/3 z-20 bg-transparent border-0 cursor-pointer"
                />
              </div>

              {/* Below-stage Controls */}
              <div className="w-full max-w-[390px] flex items-center justify-between mt-4 text-xs">
                <button
                  type="button"
                  onClick={() => setStoryIdx((i) => (i - 1 + slides.length) % slides.length)}
                  className="px-3.5 py-2 rounded border border-white/15 bg-transparent text-white/80 hover:text-white cursor-pointer"
                >
                  ← Prev
                </button>
                <div className="flex gap-1.5">
                  {(["dark", "light"] as const).map((th) => (
                    <button
                      key={th}
                      type="button"
                      onClick={() => setStoryTheme(th)}
                      className={`px-2.5 py-1 rounded border cursor-pointer capitalize ${
                        storyTheme === th
                          ? "border-white bg-white text-black"
                          : "border-white/20 bg-transparent text-white/60"
                      }`}
                    >
                      {th}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setStoryIdx((i) => (i + 1) % slides.length)}
                  className="px-3.5 py-2 rounded bg-white text-black font-medium border-0 cursor-pointer"
                >
                  Next →
                </button>
              </div>
            </div>

            {/* Right: Slide Sequence Index */}
            <div className="lg:col-span-6 space-y-8 pt-1">
              <div className="divide-y divide-white/10 border-y border-white/10">
                {slides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStoryIdx(idx)}
                    className={`w-full py-3.5 flex items-center justify-between text-left bg-transparent border-0 cursor-pointer transition-colors ${
                      idx === safeStoryIdx ? "text-white font-medium" : "text-white/45 hover:text-white/80"
                    }`}
                  >
                    <span className="flex items-center gap-4 text-xs">
                      <span className="font-mono-tabular opacity-50">0{idx + 1}</span>
                      <span>{s.title}</span>
                    </span>
                    <span className="font-mono-tabular text-xs">{idx === safeStoryIdx ? "NOW" : ""}</span>
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => setView("share")}
                  className="px-4 py-2.5 rounded bg-white text-black font-medium border-0 cursor-pointer"
                >
                  {t.openShareStudio}
                </button>
                <button
                  type="button"
                  onClick={() => setView("report")}
                  className="px-4 py-2.5 rounded border border-white/20 bg-transparent text-white/80 hover:text-white cursor-pointer"
                >
                  {t.openFullReport}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ==================== FULL REPORT VIEW ==================== */}
      {view === "report" && (
        <section className="max-w-5xl mx-auto px-5 py-10 space-y-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-8 border-b border-white/10">
            <div className="space-y-2">
              <div className="flex items-center gap-3 text-xs text-white/50">
                <span className="font-medium text-white">@{recap.profile.handle}</span>
                <span className="font-mono-tabular">{recap.year}</span>
                <span>{dateSpan}</span>
              </div>
              <h1 className="text-4xl sm:text-6xl font-semibold tracking-tight tabular-nums">
                {formatCompactNumber(recap.tokens.total)} tokens
              </h1>
              <p className="text-sm text-white/55">{metaphor}</p>
            </div>
            <div className="flex gap-2 text-xs">
              <button
                type="button"
                onClick={() => setView("story")}
                className="px-3.5 py-2 rounded border border-white/20 bg-transparent text-white cursor-pointer"
              >
                {t.navStory}
              </button>
              <button
                type="button"
                onClick={() => setView("share")}
                className="px-3.5 py-2 rounded bg-white text-black font-medium border-0 cursor-pointer"
              >
                {t.navShare}
              </button>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-8">
            {hasCost && (
              <div>
                <div className="text-xs text-white/45">{t.apiValue}</div>
                <div className="text-2xl sm:text-3xl font-semibold tabular-nums mt-1.5">
                  {formatUsd(recap.tokens.estimatedApiCostUsd)}
                </div>
                {recap.tokens.cacheSavingsUsd !== undefined && cacheHitPct !== null && (
                  <div className="text-xs text-white/45 mt-1">
                    {t.cacheSaved} {formatUsd(recap.tokens.cacheSavingsUsd)} ({cacheHitPct}%)
                  </div>
                )}
              </div>
            )}
            <div>
              <div className="text-xs text-white/45">{t.activeDays}</div>
              <div className="text-2xl sm:text-3xl font-semibold tabular-nums mt-1.5">
                {recap.activity.activeDays} / {timeline.spanDays}
              </div>
              <div className="text-xs text-white/45 mt-1">
                {t.longestStreak} {recap.activity.longestStreakDays}d
              </div>
            </div>
            {recap.activity.peakDay && (
              <div>
                <div className="text-xs text-white/45">{t.peakDay}</div>
                <div className="text-2xl sm:text-3xl font-semibold tabular-nums mt-1.5">
                  {formatShortDate(recap.activity.peakDay.date, locale)}
                </div>
                <div className="text-xs text-white/45 mt-1">
                  {formatCompactNumber(recap.activity.peakDay.tokens)} tokens
                </div>
              </div>
            )}
            {hasHours && hourSummary ? (
              <div>
                <div className="text-xs text-white/45">{t.peakHour}</div>
                <div className="text-2xl sm:text-3xl font-semibold tabular-nums mt-1.5">
                  {hourSummary.peakLabel}
                </div>
                <div className="text-xs text-white/45 mt-1">
                  {locale === "ko" ? hourSummary.peakPeriodKo : hourSummary.peakPeriodEn}
                </div>
              </div>
            ) : (
              <div>
                <div className="text-xs text-white/45">{t.sessions}</div>
                <div className="text-2xl sm:text-3xl font-semibold tabular-nums mt-1.5">
                  {recap.activity.totalSessions.toLocaleString("en-US")}
                </div>
                <div className="text-xs text-white/45 mt-1">{topModel?.name ?? ""}</div>
              </div>
            )}
          </div>

          {/* Primary Horizontal Semantic Timeline */}
          <div className="rounded-xl border border-white/10 bg-[#0D0D10] p-6 space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <h2 className="text-sm font-medium">
                  {timeline.mode === "daily"
                    ? t.zoomedSpanLabel
                    : timeline.legend.length > 1
                      ? t.monthlyShiftLabel
                      : t.monthlyVolumeLabel}
                </h2>
                <p className="text-xs text-white/45 mt-1">{t.hoverHint}</p>
              </div>
              <div className="font-mono-tabular text-xs text-white/80 min-h-[16px]">
                {hoveredBucket ? (
                  hoveredBucket.stacks.length > 0 ? (
                    <span className="flex flex-wrap items-center gap-3">
                      <span className="text-white/50">
                        {locale === "ko" ? hoveredBucket.labelKo : hoveredBucket.labelEn}
                      </span>
                      {hoveredBucket.stacks.map((s) => (
                        <span key={s.name} className="inline-flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-xs inline-block" style={{ backgroundColor: s.color }} />
                          <span>
                            {s.name} {formatCompactNumber(s.value)}
                          </span>
                        </span>
                      ))}
                    </span>
                  ) : (
                    <span>
                      {locale === "ko" ? hoveredBucket.labelKo : hoveredBucket.labelEn} {t.noActivity}
                    </span>
                  )
                ) : null}
              </div>
            </div>

            <TimelineCanvas
              timeline={timeline}
              locale={locale}
              theme={DARK_CHART_THEME}
              hoverIndex={hoverIdx}
              onHoverChange={setHoverIdx}
              width={920}
              height={260}
              className="w-full h-64 cursor-crosshair"
            />

            <div className="flex flex-wrap gap-5 text-xs text-white/65">
              {timeline.legend.map((item) => (
                <span key={item.name} className="inline-flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-xs inline-block" style={{ backgroundColor: item.color }} />
                  <span>{item.name}</span>
                  <span className="font-mono-tabular text-white/45">{item.share}%</span>
                </span>
              ))}
            </div>
          </div>

          {/* Secondary Grid: 24h Rhythm + Models & Focus Areas */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {hasHours && hourSummary && recap.activity.byHour && (
              <div className="lg:col-span-6 rounded-xl border border-white/10 bg-[#0D0D10] p-6 space-y-4">
                <div className="flex items-baseline justify-between">
                  <h2 className="text-sm font-medium">{t.visHours}</h2>
                  <span className="font-mono-tabular text-xs text-white/60">
                    {hourSummary.peakLabel} {locale === "ko" ? hourSummary.peakPeriodKo : hourSummary.peakPeriodEn}
                  </span>
                </div>
                <HoursCanvas
                  byHour={recap.activity.byHour}
                  theme={DARK_CHART_THEME}
                  width={540}
                  height={190}
                  className="w-full h-44"
                />
                <div className="grid grid-cols-4 gap-2 pt-3 border-t border-white/10 text-xs">
                  {hourSummary.quadrants.map((q) => (
                    <div key={q.key}>
                      <div className="text-white/45">{locale === "ko" ? q.ko : q.en}</div>
                      <div className="font-mono-tabular font-medium mt-0.5">{q.pct}%</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div
              className={`${
                hasHours ? "lg:col-span-6" : "lg:col-span-12"
              } rounded-xl border border-white/10 bg-[#0D0D10] p-6 flex flex-col justify-between space-y-6`}
            >
              <div className="space-y-6">
                <div className="space-y-3">
                  <div className="text-xs text-white/45">{t.models}</div>
                  {rolledModels.map((m) => (
                    <div key={m.name} className="flex items-center justify-between text-xs">
                      <span>{m.name}</span>
                      <span className="font-mono-tabular text-white/60">{m.share}%</span>
                    </div>
                  ))}
                </div>

                {hasFocus && recap.breakdown.focusAreas && (
                  <div className="space-y-3 pt-4 border-t border-white/10">
                    <div className="text-xs text-white/45">{t.focusAreas}</div>
                    {recap.breakdown.focusAreas.map((d) => (
                      <div key={d.label} className="flex items-center justify-between gap-4 text-xs">
                        <span className="truncate">{locale === "en" && d.labelEn ? d.labelEn : d.label}</span>
                        <span className="font-mono-tabular text-white/60 shrink-0">{Math.round(d.share)}%</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-white/10 space-y-2">
                <div className="text-xs text-white/45">{t.workPattern}</div>
                <p className="text-sm leading-relaxed text-white/85">{observationText}</p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ==================== SHARE STUDIO VIEW ==================== */}
      {view === "share" && (
        <section className="max-w-6xl mx-auto px-5 py-8 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-6 flex flex-col items-center space-y-3">
              <div
                className={`aspect-[9/16] w-full max-w-[390px] rounded-2xl border border-white/15 overflow-hidden ${
                  shareMode === "sticker" ? "checker-bg" : ""
                }`}
              >
                <canvas ref={exportCanvasRef} className="w-full h-full block" />
              </div>
              <div className="font-mono-tabular text-xs text-white/40">1080 × 1920 PNG</div>
            </div>

            <div className="lg:col-span-6 space-y-7 pt-1">
              <div>
                <h2 className="text-xl font-semibold tracking-tight">{t.shareTitle}</h2>
                <p className="text-xs text-white/50 mt-1.5 leading-relaxed">{t.shareDesc}</p>
              </div>

              <div className="space-y-2">
                <div className="text-xs text-white/45">{t.formatLabel}</div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  {(
                    [
                      ["poster", "Poster"],
                      ["sticker", "Transparent PNG"],
                      ["photo", "Photo Overlay"],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setShareMode(val)}
                      className={`py-2.5 rounded border cursor-pointer font-medium ${
                        shareMode === val
                          ? "border-white bg-white text-black"
                          : "border-white/20 bg-transparent text-white/65 hover:text-white"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {shareMode === "poster" && (
                <div className="space-y-2">
                  <div className="text-xs text-white/45">{t.backgroundLabel}</div>
                  <div className="flex gap-2 text-xs">
                    {(["dark", "light"] as const).map((bg) => (
                      <button
                        key={bg}
                        type="button"
                        onClick={() => setShareBg(bg)}
                        className={`px-3.5 py-1.5 rounded border cursor-pointer capitalize ${
                          shareBg === bg
                            ? "border-white bg-white text-black"
                            : "border-white/20 bg-transparent text-white/65"
                        }`}
                      >
                        {bg}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {shareMode === "sticker" && (
                <div className="space-y-2">
                  <div className="text-xs text-white/45">{t.stickerInkLabel}</div>
                  <div className="flex gap-2 text-xs">
                    {(["white", "black"] as const).map((ink) => (
                      <button
                        key={ink}
                        type="button"
                        onClick={() => setStickerInk(ink)}
                        className={`px-3.5 py-1.5 rounded border cursor-pointer capitalize ${
                          stickerInk === ink
                            ? "border-white bg-white text-black"
                            : "border-white/20 bg-transparent text-white/65"
                        }`}
                      >
                        {ink}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {shareMode === "photo" && (
                <div className="space-y-2">
                  <div className="text-xs text-white/45">{t.photoLabel}</div>
                  <label className="inline-block px-4 py-2.5 rounded border border-white/25 bg-white/[0.04] hover:bg-white/[0.08] text-xs cursor-pointer">
                    {t.choosePhoto}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handlePhotoSelect(e.target.files?.[0])}
                      className="hidden"
                    />
                  </label>
                </div>
              )}

              <div className="pt-4 border-t border-white/10 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleDownloadStory}
                  className="px-5 py-3 rounded bg-white text-black font-semibold text-xs border-0 cursor-pointer hover:bg-white/90"
                >
                  {t.downloadStoryPng} ↓
                </button>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="px-4 py-3 rounded border border-white/20 bg-transparent text-white text-xs cursor-pointer hover:border-white/50"
                >
                  {t.copyLink}
                </button>
              </div>
            </div>
          </div>

          {/* 4:5 Feed Carousel Strip */}
          <div className="pt-8 border-t border-white/10 space-y-4">
            <h3 className="text-sm font-medium">{t.feedCarouselTitle}</h3>
            <div className="flex gap-5 overflow-x-auto pb-2 no-scrollbar">
              {([0, 1, 2, 3] as const).map((idx) => (
                <FeedPreviewCard
                  key={idx}
                  frameIndex={idx}
                  recap={recap}
                  visibility={visibility}
                  locale={locale}
                  bg={shareBg}
                  downloadLabel={t.downloadFrame}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded bg-white text-black text-xs font-medium shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  );
}
