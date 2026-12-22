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
import { DARK_CHART_THEME, HoursCanvas, TimelineCanvas } from "./charts";
import { renderStoryExportCanvas, type ShareBg, type ShareMode, type StickerInk } from "./share-renderer";

type SharePreset = "dark" | "light" | "sticker" | "photo";

interface RecapExperienceProps {
  recap: RecapData;
  shareUrl?: string;
  demoMode?: "sparse" | "typical" | "heavy";
}

export function RecapExperience({ recap, shareUrl, demoMode }: RecapExperienceProps) {
  const [locale, setLocale] = useState<Locale>(recap.locale ?? "ko");
  const [hoverIdx, setHoverIdx] = useState(-1);
  const [visibility, setVisibility] = useState<RecapVisibility>(recap.visibility);

  // Clean share modal state
  const [shareOpen, setShareOpen] = useState(false);
  const [preset, setPreset] = useState<SharePreset>("dark");
  const [stickerInk, setStickerInk] = useState<StickerInk>("white");
  const [photoImg, setPhotoImg] = useState<HTMLImageElement | null>(null);
  const [showPrivacyOpts, setShowPrivacyOpts] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const exportCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const isKo = locale === "ko";
  const timeline = useMemo(() => buildTimelineView(recap, locale), [recap, locale]);
  const hourSummary = useMemo(() => computeHourSummary(recap.activity.byHour), [recap.activity.byHour]);
  const rolledModels = useMemo(() => rollupModels(recap.breakdown.models, 3, locale), [recap.breakdown.models, locale]);
  const cacheHitPct = useMemo(() => computeCacheHitPct(recap.tokens), [recap.tokens]);
  const metaphor = useMemo(() => computeScaleMetaphor(recap.tokens.total, locale), [recap.tokens.total, locale]);
  const dateSpan = useMemo(() => formatDateSpan(recap, locale), [recap, locale]);

  const hasCost = visibility.showCost && recap.tokens.estimatedApiCostUsd !== undefined;
  const hasHours = visibility.showHours && hourSummary !== null && Boolean(recap.activity.byHour);
  const hasFocus = visibility.showFocusAreas && Boolean(recap.breakdown.focusAreas?.length);

  const observationText =
    locale === "en" && recap.narrative?.observationEn
      ? recap.narrative.observationEn
      : recap.narrative?.observation ??
        (isKo
          ? `${recap.activity.activeDays}일 동안 ${formatCompactNumber(recap.tokens.total)} 토큰을 주고받았습니다.`
          : `Exchanged ${formatCompactNumber(recap.tokens.total)} tokens across ${recap.activity.activeDays} active days.`);

  const hoveredBucket = hoverIdx >= 0 ? timeline.buckets[hoverIdx] : undefined;

  useEffect(() => {
    if (!shareOpen || !exportCanvasRef.current) return;
    const mode: ShareMode = preset === "sticker" ? "sticker" : preset === "photo" ? "photo" : "poster";
    const bg: ShareBg = preset === "light" ? "light" : "dark";
    renderStoryExportCanvas(exportCanvasRef.current, recap, visibility, locale, {
      mode,
      bg,
      ink: stickerInk,
      photoImg,
    });
  }, [shareOpen, preset, stickerInk, photoImg, recap, visibility, locale]);

  useEffect(() => {
    if (!shareOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShareOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shareOpen]);

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 1800);
  };

  const handleDownloadPng = () => {
    if (!exportCanvasRef.current) return;
    const link = document.createElement("a");
    link.download = `recap-${recap.year}-${recap.profile.handle}-${preset}.png`;
    link.href = exportCanvasRef.current.toDataURL("image/png");
    link.click();
    notify(isKo ? "1080×1920 PNG 저장됨" : "Saved 1080×1920 PNG");
  };

  const handleCopyLink = () => {
    const target = shareUrl || (typeof window !== "undefined" ? window.location.href : "");
    if (target) {
      navigator.clipboard?.writeText(target).catch(() => {});
      notify(isKo ? "공유 링크 복사됨" : "Link copied");
    }
  };

  const handlePhotoFile = (file: File | undefined) => {
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      setPhotoImg(img);
      setPreset("photo");
    };
    img.src = URL.createObjectURL(file);
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-white">
      {/* Ultra-Minimal Single-Row Header */}
      <header className="sticky top-0 z-30 bg-[#09090B]/90 backdrop-blur border-b border-white/10">
        <div className="max-w-4xl mx-auto px-5 h-14 flex items-center justify-between text-xs">
          <Link href="/" className="text-sm font-semibold tracking-tight text-white hover:opacity-80">
            Recap
          </Link>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setLocale((l) => (l === "ko" ? "en" : "ko"))}
              className="px-2 py-1 text-white/55 hover:text-white bg-transparent border-0 cursor-pointer font-mono-tabular"
            >
              {locale.toUpperCase()}
            </button>
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="px-3.5 py-1.5 rounded-md bg-white text-black font-medium border-0 cursor-pointer hover:bg-white/90"
            >
              {isKo ? "공유 / 저장" : "Share / Save"}
            </button>
          </div>
        </div>
      </header>

      {/* Single Clean Vertical Report */}
      <main className="max-w-4xl mx-auto px-5 py-12 sm:py-16 space-y-14">
        {/* 1. Hero Metric */}
        <section className="space-y-8">
          <div className="space-y-3">
            <div className="flex items-center gap-3 text-xs text-white/50">
              <span className="font-medium text-white">@{recap.profile.handle}</span>
              <span className="font-mono-tabular">{recap.year}</span>
              <span>{dateSpan}</span>
            </div>
            <h1 className="text-5xl sm:text-7xl font-semibold tracking-tight tabular-nums leading-none">
              {formatCompactNumber(recap.tokens.total)}
              <span className="text-2xl sm:text-3xl font-normal text-white/45 ml-3">tokens</span>
            </h1>
            <p className="text-sm sm:text-base text-white/55">{metaphor}</p>
          </div>

          {/* 3-4 Quiet Numbers */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-6 border-t border-white/10">
            <div>
              <div className="text-xs text-white/45">{isKo ? "활동일" : "Active days"}</div>
              <div className="text-2xl font-semibold font-mono-tabular mt-1">
                {recap.activity.activeDays}
                <span className="text-xs font-normal text-white/45 ml-1">/ {timeline.spanDays}</span>
              </div>
              <div className="text-xs text-white/40 mt-0.5">
                {isKo ? `최장 ${recap.activity.longestStreakDays}일 연속` : `${recap.activity.longestStreakDays}d streak`}
              </div>
            </div>

            {hasCost && (
              <div>
                <div className="text-xs text-white/45">{isKo ? "API 정가 환산" : "API value"}</div>
                <div className="text-2xl font-semibold font-mono-tabular mt-1">
                  {formatUsd(recap.tokens.estimatedApiCostUsd)}
                </div>
                {recap.tokens.cacheSavingsUsd !== undefined && cacheHitPct !== null && (
                  <div className="text-xs text-white/40 mt-0.5">
                    {isKo ? `캐시 절약 ${formatUsd(recap.tokens.cacheSavingsUsd)}` : `${formatUsd(recap.tokens.cacheSavingsUsd)} cached`}
                  </div>
                )}
              </div>
            )}

            {recap.activity.peakDay && (
              <div>
                <div className="text-xs text-white/45">{isKo ? "피크 데이" : "Peak day"}</div>
                <div className="text-2xl font-semibold font-mono-tabular mt-1">
                  {formatShortDate(recap.activity.peakDay.date, locale)}
                </div>
                <div className="text-xs text-white/40 mt-0.5">
                  {formatCompactNumber(recap.activity.peakDay.tokens)}
                </div>
              </div>
            )}

            {hasHours && hourSummary ? (
              <div>
                <div className="text-xs text-white/45">{isKo ? "피크 시간" : "Peak hour"}</div>
                <div className="text-2xl font-semibold font-mono-tabular mt-1">{hourSummary.peakLabel}</div>
                <div className="text-xs text-white/40 mt-0.5">
                  {isKo ? hourSummary.peakPeriodKo : hourSummary.peakPeriodEn}
                </div>
              </div>
            ) : (
              <div>
                <div className="text-xs text-white/45">{isKo ? "세션" : "Sessions"}</div>
                <div className="text-2xl font-semibold font-mono-tabular mt-1">
                  {recap.activity.totalSessions.toLocaleString("en-US")}
                </div>
                <div className="text-xs text-white/40 mt-0.5">{recap.breakdown.models[0]?.name ?? ""}</div>
              </div>
            )}
          </div>
        </section>

        {/* 2. Primary Timeline Chart */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-medium text-white/90">
              {timeline.mode === "daily"
                ? isKo
                  ? `${timeline.spanDays}일 활동 추이`
                  : `${timeline.spanDays}-day activity`
                : timeline.legend.length > 1
                  ? isKo
                    ? "월별 에이전트 변화"
                    : "Monthly agent shift"
                  : isKo
                    ? "월별 사용 추이"
                    : "Monthly volume"}
            </h2>
            <div className="font-mono-tabular text-xs text-white/75 min-h-[16px]">
              {hoveredBucket ? (
                hoveredBucket.stacks.length > 0 ? (
                  <span className="flex flex-wrap items-center gap-3">
                    <span className="text-white/45">
                      {isKo ? hoveredBucket.labelKo : hoveredBucket.labelEn}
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
                  <span className="text-white/45">
                    {isKo ? `${hoveredBucket.labelKo} 활동 없음` : `${hoveredBucket.labelEn} no activity`}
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
            width={860}
            height={240}
            className="w-full h-56 sm:h-60 cursor-crosshair"
          />

          <div className="flex flex-wrap gap-5 text-xs text-white/60 pt-1">
            {timeline.legend.map((item) => (
              <span key={item.name} className="inline-flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-xs inline-block" style={{ backgroundColor: item.color }} />
                <span>{item.name}</span>
                <span className="font-mono-tabular text-white/40">{item.share}%</span>
              </span>
            ))}
          </div>
        </section>

        {/* 3. Rhythm + Breakdown (Two calm columns, zero card chrome) */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-12 pt-8 border-t border-white/10">
          {hasHours && hourSummary && recap.activity.byHour && (
            <div className="space-y-5">
              <div className="flex items-baseline justify-between">
                <h2 className="text-sm font-medium text-white/90">{isKo ? "하루의 리듬" : "Daily rhythm"}</h2>
                <span className="font-mono-tabular text-xs text-white/50">
                  {hourSummary.peakLabel} {isKo ? hourSummary.peakPeriodKo : hourSummary.peakPeriodEn}
                </span>
              </div>
              <HoursCanvas
                byHour={recap.activity.byHour}
                theme={DARK_CHART_THEME}
                width={440}
                height={165}
                className="w-full h-36"
              />
              <div className="grid grid-cols-4 gap-2 text-xs">
                {hourSummary.quadrants.map((q) => (
                  <div key={q.key}>
                    <div className="text-white/40">{isKo ? q.ko : q.en}</div>
                    <div className="font-mono-tabular text-white/85 mt-0.5">{q.pct}%</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className={`space-y-8 ${hasHours ? "" : "md:col-span-2 max-w-xl"}`}>
            <div className="space-y-3">
              <h2 className="text-sm font-medium text-white/90">{isKo ? "주요 모델" : "Models"}</h2>
              <div className="space-y-2.5 text-xs">
                {rolledModels.map((m) => (
                  <div key={m.name} className="flex items-center justify-between">
                    <span className="text-white/85">{m.name}</span>
                    <span className="font-mono-tabular text-white/50">{m.share}%</span>
                  </div>
                ))}
              </div>
            </div>

            {hasFocus && recap.breakdown.focusAreas && (
              <div className="space-y-3">
                <h2 className="text-sm font-medium text-white/90">{isKo ? "작업 영역" : "Focus areas"}</h2>
                <div className="space-y-2.5 text-xs">
                  {recap.breakdown.focusAreas.map((d) => (
                    <div key={d.label} className="flex items-center justify-between gap-4">
                      <span className="truncate text-white/85">
                        {locale === "en" && d.labelEn ? d.labelEn : d.label}
                      </span>
                      <span className="font-mono-tabular text-white/50 shrink-0">{Math.round(d.share)}%</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 4. Concise Observation + Bottom Share CTA */}
        <section className="pt-8 border-t border-white/10 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <p className="text-sm sm:text-base leading-relaxed text-white/75 max-w-xl">{observationText}</p>
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="px-4 py-2.5 rounded-md bg-white text-black font-medium text-xs shrink-0 border-0 cursor-pointer hover:bg-white/90 self-start sm:self-end"
          >
            {isKo ? "인스타 카드로 저장 →" : "Save Instagram Card →"}
          </button>
        </section>

        {/* Quiet Demo Switcher (only visible on /demo/* routes) */}
        {demoMode && (
          <footer className="pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-white/45">
            <span>{isKo ? "다른 데이터 규모 비교" : "Compare sample profiles"}</span>
            <div className="flex items-center gap-4">
              {(["sparse", "typical", "heavy"] as const).map((p) => (
                <Link
                  key={p}
                  href={`/demo/${p}`}
                  className={
                    demoMode === p
                      ? "text-white font-medium underline underline-offset-4"
                      : "text-white/50 hover:text-white"
                  }
                >
                  {p === "sparse" ? "Sparse (14d)" : p === "typical" ? "Typical (248d)" : "Heavy (2.4B)"}
                </Link>
              ))}
            </div>
          </footer>
        )}
      </main>

      {/* ==================== SINGLE CLEAN SHARE MODAL ==================== */}
      {shareOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setShareOpen(false)}
        >
          <div
            className="w-full max-w-3xl rounded-2xl border border-white/15 bg-[#0E0E11] p-6 sm:p-8 space-y-6 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">{isKo ? "인스타 스토리 카드" : "Instagram Story Card"}</h2>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                className="text-xs text-white/50 hover:text-white bg-transparent border-0 cursor-pointer"
              >
                {isKo ? "닫기" : "Close"}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
              {/* Preview */}
              <div className="md:col-span-6 flex justify-center">
                <div
                  className={`aspect-[9/16] w-full max-w-[270px] rounded-xl border border-white/15 overflow-hidden ${
                    preset === "sticker" ? "checker-bg" : ""
                  }`}
                >
                  <canvas ref={exportCanvasRef} className="w-full h-full block" />
                </div>
              </div>

              {/* Minimal Controls */}
              <div className="md:col-span-6 space-y-6 text-xs">
                <div className="space-y-2">
                  <div className="text-white/45">{isKo ? "스타일" : "Style"}</div>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        ["dark", "Dark"],
                        ["light", "Light"],
                        ["sticker", isKo ? "투명 스티커" : "Transparent"],
                        ["photo", isKo ? "내 사진 위에" : "Photo overlay"],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setPreset(id)}
                        className={`py-2.5 px-3 rounded-md border cursor-pointer font-medium ${
                          preset === id
                            ? "border-white bg-white text-black"
                            : "border-white/15 bg-transparent text-white/70 hover:text-white"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {preset === "sticker" && (
                  <div className="flex items-center gap-2">
                    <span className="text-white/45 mr-1">{isKo ? "글자색" : "Ink"}</span>
                    {(["white", "black"] as const).map((ink) => (
                      <button
                        key={ink}
                        type="button"
                        onClick={() => setStickerInk(ink)}
                        className={`px-3 py-1.5 rounded border cursor-pointer capitalize ${
                          stickerInk === ink
                            ? "border-white bg-white text-black"
                            : "border-white/15 bg-transparent text-white/65"
                        }`}
                      >
                        {ink}
                      </button>
                    ))}
                  </div>
                )}

                {preset === "photo" && (
                  <div>
                    <label className="inline-block px-3.5 py-2 rounded-md border border-white/25 bg-white/[0.04] hover:bg-white/[0.08] cursor-pointer">
                      {isKo ? "사진 선택 (서버 전송 안 됨)" : "Choose photo (stays local)"}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handlePhotoFile(e.target.files?.[0])}
                        className="hidden"
                      />
                    </label>
                  </div>
                )}

                {/* Collapsible privacy toggles */}
                <div className="pt-2 border-t border-white/10 space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setShowPrivacyOpts((v) => !v)}
                    className="text-white/50 hover:text-white bg-transparent border-0 p-0 cursor-pointer"
                  >
                    {showPrivacyOpts
                      ? isKo
                        ? "항목 숨기기 접기 −"
                        : "Hide privacy options −"
                      : isKo
                        ? "금액 / 시간대 숨기기 +"
                        : "Hide cost / hours +"}
                  </button>
                  {showPrivacyOpts && (
                    <div className="flex flex-col gap-2 pt-1 text-white/75">
                      {recap.tokens.estimatedApiCostUsd !== undefined && (
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={visibility.showCost}
                            onChange={(e) => setVisibility((v) => ({ ...v, showCost: e.target.checked }))}
                            className="accent-white"
                          />
                          <span>{isKo ? "API 환산 금액 표시" : "Show API cost"}</span>
                        </label>
                      )}
                      {hourSummary && (
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={visibility.showHours}
                            onChange={(e) => setVisibility((v) => ({ ...v, showHours: e.target.checked }))}
                            className="accent-white"
                          />
                          <span>{isKo ? "활동 시간대 표시" : "Show active hours"}</span>
                        </label>
                      )}
                      {Boolean(recap.breakdown.focusAreas?.length) && (
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={visibility.showFocusAreas}
                            onChange={(e) => setVisibility((v) => ({ ...v, showFocusAreas: e.target.checked }))}
                            className="accent-white"
                          />
                          <span>{isKo ? "작업 영역 표시" : "Show focus areas"}</span>
                        </label>
                      )}
                    </div>
                  )}
                </div>

                {/* Primary Actions */}
                <div className="flex flex-col gap-2 pt-2">
                  <button
                    type="button"
                    onClick={handleDownloadPng}
                    className="w-full py-3 rounded-md bg-white text-black font-semibold border-0 cursor-pointer hover:bg-white/90"
                  >
                    {isKo ? "1080×1920 PNG 저장" : "Download 1080×1920 PNG"}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="w-full py-2.5 rounded-md border border-white/20 bg-transparent text-white/85 hover:text-white cursor-pointer"
                  >
                    {isKo ? "공유 링크 복사" : "Copy share link"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-md bg-white text-black text-xs font-medium shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  );
}
