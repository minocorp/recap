"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  buildTimelineView,
  computeHourSummary,
  computeScaleMetaphor,
  formatCompactNumber,
  formatDateSpan,
  formatUsd,
  type Locale,
  type RecapData,
} from "@minocorp/recap-schema";
import { DARK_CHART_THEME, HoursCanvas, TimelineCanvas } from "./charts";
import { renderStoryExportCanvas, type ShareBg, type ShareMode } from "./share-renderer";

type SharePreset = "dark" | "light" | "sticker" | "photo";

interface RecapExperienceProps {
  recap: RecapData;
  shareUrl?: string;
  onResetLocal?: () => void;
}

export function RecapExperience({ recap, shareUrl, onResetLocal }: RecapExperienceProps) {
  const [locale, setLocale] = useState<Locale>(recap.locale ?? "ko");
  const [slideIdx, setSlideIdx] = useState(0);
  const [shareOpen, setShareOpen] = useState(false);
  const [preset, setPreset] = useState<SharePreset>("dark");
  const [photoImg, setPhotoImg] = useState<HTMLImageElement | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const exportCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const isKo = locale === "ko";
  const timeline = useMemo(() => buildTimelineView(recap, locale), [recap, locale]);
  const hourSummary = useMemo(() => computeHourSummary(recap.activity.byHour), [recap.activity.byHour]);
  const metaphor = useMemo(() => computeScaleMetaphor(recap.tokens.total, locale), [recap.tokens.total, locale]);
  const dateSpan = useMemo(() => formatDateSpan(recap, locale), [recap, locale]);

  const hasCost = recap.visibility.showCost && recap.tokens.estimatedApiCostUsd !== undefined;
  const hasHours = recap.visibility.showHours && hourSummary !== null && Boolean(recap.activity.byHour);
  const hasFocus = recap.visibility.showFocusAreas && Boolean(recap.breakdown.focusAreas?.length);
  const topModel = recap.breakdown.models[0];

  const slides = useMemo(() => {
    const arr: Array<"scale" | "timeline" | "hours" | "focus" | "summary"> = ["scale", "timeline"];
    if (hasHours) arr.push("hours");
    arr.push("focus", "summary");
    return arr;
  }, [hasHours]);

  const safeIdx = slideIdx >= slides.length ? 0 : slideIdx;
  const activeSlide = slides[safeIdx] ?? "scale";

  const observationText =
    locale === "en" && recap.narrative?.observationEn
      ? recap.narrative.observationEn
      : recap.narrative?.observation ??
        (isKo
          ? `${recap.activity.activeDays}일 동안 ${formatCompactNumber(recap.tokens.total)} 토큰을 주고받았습니다.`
          : `Exchanged ${formatCompactNumber(recap.tokens.total)} tokens across ${recap.activity.activeDays} active days.`);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (shareOpen) {
        if (e.key === "Escape") setShareOpen(false);
        return;
      }
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        setSlideIdx((i) => (i + 1) % slides.length);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setSlideIdx((i) => (i - 1 + slides.length) % slides.length);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shareOpen, slides.length]);

  useEffect(() => {
    if (!shareOpen || !exportCanvasRef.current) return;
    const mode: ShareMode = preset === "sticker" ? "sticker" : preset === "photo" ? "photo" : "poster";
    const bg: ShareBg = preset === "light" ? "light" : "dark";
    renderStoryExportCanvas(exportCanvasRef.current, recap, recap.visibility, locale, {
      mode,
      bg,
      ink: "white",
      photoImg,
    });
  }, [shareOpen, preset, photoImg, recap, locale]);

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2000);
  };

  const getPngBlob = (): Promise<Blob | null> =>
    new Promise((resolve) => {
      const c = exportCanvasRef.current;
      if (!c) return resolve(null);
      c.toBlob((blob) => resolve(blob), "image/png");
    });

  const handleShareOrSave = async () => {
    const c = exportCanvasRef.current;
    if (!c) return;
    const filename = `recap-${recap.year}-${recap.profile.handle}-${preset}.png`;
    const blob = await getPngBlob();

    // Try native mobile OS share sheet first (iOS Safari / Android Chrome -> Instagram, Photos, etc.)
    if (blob && typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        const file = new File([blob], filename, { type: "image/png" });
        if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: `Recap ${recap.year}` });
          return;
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }

    // Fallback: crisp PNG download
    const a = document.createElement("a");
    a.download = filename;
    a.href = c.toDataURL("image/png");
    a.click();
    notify(isKo ? "1080×1920 PNG 저장됨" : "Saved 1080×1920 PNG");
  };

  const handleCopyImage = async () => {
    const blob = await getPngBlob();
    try {
      if (blob && navigator.clipboard && typeof window.ClipboardItem !== "undefined") {
        await navigator.clipboard.write([new window.ClipboardItem({ "image/png": blob })]);
        notify(isKo ? "이미지 복사됨 — 인스타 스토리에 붙여넣으세요" : "Image copied — paste in Instagram Story");
        return;
      }
    } catch {
      // fall through
    }
    notify(isKo ? "이 브라우저에서는 저장 버튼을 사용해주세요" : "Use Save PNG on this browser");
  };

  const handleCopyLink = () => {
    const target = shareUrl || (typeof window !== "undefined" ? window.location.href : "");
    if (target) {
      navigator.clipboard?.writeText(target).catch(() => {});
      notify(isKo ? "링크 복사됨" : "Link copied");
    }
  };

  const handlePhotoSelect = (file: File | undefined) => {
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      setPhotoImg(img);
      setPreset("photo");
    };
    img.src = URL.createObjectURL(file);
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-white flex flex-col">
      {/* Minimal Top Bar */}
      <header className="w-full max-w-2xl mx-auto px-5 h-14 flex items-center justify-between text-xs shrink-0">
        {onResetLocal ? (
          <button
            type="button"
            onClick={onResetLocal}
            className="text-sm font-semibold tracking-tight text-white bg-transparent border-0 cursor-pointer p-0"
          >
            Recap
          </button>
        ) : (
          <Link href="/" className="text-sm font-semibold tracking-tight text-white hover:opacity-80">
            Recap
          </Link>
        )}

        <div className="flex items-center gap-4">
          {onResetLocal ? (
            <button
              type="button"
              onClick={onResetLocal}
              className="text-white/50 hover:text-white bg-transparent border-0 cursor-pointer p-0"
            >
              {isKo ? "홈으로" : "Home"}
            </button>
          ) : (
            <Link href="/" className="text-white/50 hover:text-white">
              {isKo ? "나도 만들기" : "Make yours"}
            </Link>
          )}
          <button
            type="button"
            onClick={() => setLocale((l) => (l === "ko" ? "en" : "ko"))}
            className="text-white/55 hover:text-white bg-transparent border-0 cursor-pointer p-0 font-mono-tabular"
          >
            {locale.toUpperCase()}
          </button>
        </div>
      </header>

      {/* Centered 9:16 Story Stage */}
      <main className="flex-1 flex flex-col items-center justify-center px-5 py-6">
        <div className="w-full max-w-[380px] space-y-4">
          <div className="aspect-[9/16] w-full rounded-2xl border border-white/12 bg-[#0D0D10] relative overflow-hidden flex flex-col justify-between select-none">
            {/* Progress + Top Row */}
            <div className="px-6 pt-5 z-20 space-y-3.5">
              <div className="flex gap-1.5">
                {slides.map((s, idx) => (
                  <div
                    key={s}
                    className="flex-1 h-[2px]"
                    style={{
                      backgroundColor: idx <= safeIdx ? "#FFFFFF" : "rgba(255,255,255,0.14)",
                      opacity: idx < safeIdx ? 0.45 : 1,
                    }}
                  />
                ))}
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-white/80">@{recap.profile.handle}</span>
                <span className="font-mono-tabular text-white/45">{recap.year}</span>
              </div>
            </div>

            {/* Active Slide Body */}
            <div className="flex-1 px-6 py-5 flex flex-col justify-between relative z-10">
              {activeSlide === "scale" && (
                <div className="flex flex-col justify-between h-full py-4">
                  <div className="text-xs text-white/45">{dateSpan}</div>
                  <div className="my-auto space-y-3">
                    <div className="font-semibold tracking-tight tabular-nums leading-none text-[68px]">
                      {formatCompactNumber(recap.tokens.total)}
                    </div>
                    <div className="text-sm font-medium">
                      {isKo ? `${recap.year}년 AI와 오간 토큰` : "Tokens exchanged with AI"}
                    </div>
                    <p className="text-sm text-white/50 leading-relaxed">{metaphor}</p>
                  </div>
                  <div className={`grid ${hasCost ? "grid-cols-2" : "grid-cols-1"} gap-4 pt-5 border-t border-white/10`}>
                    <div>
                      <div className="text-xs text-white/45">{isKo ? "활동일" : "Active days"}</div>
                      <div className="font-mono-tabular text-xl font-medium mt-1">
                        {recap.activity.activeDays}
                        <span className="text-xs text-white/45 ml-1">/ {timeline.spanDays}</span>
                      </div>
                    </div>
                    {hasCost && (
                      <div className="text-right">
                        <div className="text-xs text-white/45">{isKo ? "API 정가 환산" : "API value"}</div>
                        <div className="font-mono-tabular text-xl font-medium mt-1">
                          {formatUsd(recap.tokens.estimatedApiCostUsd)}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeSlide === "timeline" && (
                <div className="flex flex-col justify-between h-full py-2">
                  <div>
                    <div className="text-xs text-white/45">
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
                    </div>
                    <div className="text-2xl font-semibold tracking-tight mt-1">{topModel?.name ?? "AI"}</div>
                    {topModel && (
                      <div className="text-xs text-white/45 mt-1">
                        {isKo
                          ? `가장 많이 사용한 모델 (${Math.round(topModel.share)}%)`
                          : `Primary model (${Math.round(topModel.share)}%)`}
                      </div>
                    )}
                  </div>

                  <div className="my-auto py-2">
                    <TimelineCanvas
                      timeline={timeline}
                      locale={locale}
                      theme={DARK_CHART_THEME}
                      compactLabels
                      width={560}
                      height={250}
                      className="w-full h-48"
                    />
                  </div>

                  <div className="space-y-2.5 pt-3 border-t border-white/10 text-xs">
                    {timeline.legend.map((item) => (
                      <div key={item.name} className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <span className="w-2.5 h-2.5 rounded-xs inline-block" style={{ backgroundColor: item.color }} />
                          <span className="font-medium">{item.name}</span>
                        </div>
                        <div className="flex items-center gap-4 font-mono-tabular">
                          <span className="text-white/45">{formatCompactNumber(item.tokens)}</span>
                          <span className="w-9 text-right">{item.share}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeSlide === "hours" && hourSummary && recap.activity.byHour && (
                <div className="flex flex-col justify-between h-full py-3">
                  <div>
                    <div className="text-xs text-white/45">{isKo ? "가장 집중한 시간" : "Peak focus hour"}</div>
                    <div className="flex items-baseline gap-3 mt-1.5">
                      <span className="font-semibold tracking-tight tabular-nums leading-none text-[60px]">
                        {hourSummary.peakLabel}
                      </span>
                      <span className="text-sm font-medium text-[#E07A5F]">
                        {isKo ? hourSummary.peakPeriodKo : hourSummary.peakPeriodEn}
                      </span>
                    </div>
                  </div>

                  <div className="my-auto py-2">
                    <HoursCanvas
                      byHour={recap.activity.byHour}
                      theme={DARK_CHART_THEME}
                      width={560}
                      height={210}
                      className="w-full h-40"
                    />
                  </div>

                  <div className="grid grid-cols-4 gap-2 pt-4 border-t border-white/10 text-xs">
                    {hourSummary.quadrants.map((q) => (
                      <div key={q.key}>
                        <div className="text-white/45">{isKo ? q.ko : q.en}</div>
                        <div className="font-mono-tabular font-medium mt-1">{q.pct}%</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeSlide === "focus" && (
                <div className="flex flex-col justify-between h-full py-4">
                  <div className="space-y-4">
                    <div className="text-xs text-white/45">{isKo ? "작업 패턴 요약" : "Work pattern"}</div>
                    <p className="text-xl leading-relaxed">{observationText}</p>
                  </div>

                  {hasFocus && recap.breakdown.focusAreas ? (
                    <div className="space-y-3.5 pt-5 border-t border-white/10">
                      <div className="text-xs text-white/45">{isKo ? "주요 작업 영역" : "Primary focus areas"}</div>
                      {recap.breakdown.focusAreas.slice(0, 4).map((d) => (
                        <div key={d.label} className="space-y-1.5">
                          <div className="flex justify-between gap-3 text-xs">
                            <span className="truncate font-medium">
                              {locale === "en" && d.labelEn ? d.labelEn : d.label}
                            </span>
                            <span className="font-mono-tabular text-white/50 shrink-0">{Math.round(d.share)}%</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                            <div className="h-full rounded-full bg-white/80" style={{ width: `${d.share}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-4 pt-5 border-t border-white/10">
                      <div>
                        <div className="text-xs text-white/45">{isKo ? "세션" : "Sessions"}</div>
                        <div className="font-mono-tabular text-xl font-medium mt-1">
                          {recap.activity.totalSessions.toLocaleString("en-US")}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-white/45">{isKo ? "최장 연속" : "Longest streak"}</div>
                        <div className="font-mono-tabular text-xl font-medium mt-1">
                          {recap.activity.longestStreakDays}d
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeSlide === "summary" && (
                <div className="flex flex-col justify-between h-full py-1">
                  <div className="flex items-end justify-between">
                    <div>
                      <div className="font-semibold tracking-tight tabular-nums leading-none text-[46px]">
                        {formatCompactNumber(recap.tokens.total)}
                      </div>
                      <div className="text-xs text-white/45 mt-1.5">{isKo ? "2026 총 토큰" : "2026 total tokens"}</div>
                    </div>
                    {hasCost && (
                      <div className="text-right">
                        <div className="font-mono-tabular text-lg font-medium">
                          {formatUsd(recap.tokens.estimatedApiCostUsd)}
                        </div>
                        <div className="text-xs text-white/45 mt-0.5">{isKo ? "API 환산" : "API value"}</div>
                      </div>
                    )}
                  </div>

                  <div className="my-auto py-3">
                    <TimelineCanvas
                      timeline={timeline}
                      locale={locale}
                      theme={DARK_CHART_THEME}
                      compactLabels
                      width={560}
                      height={220}
                      className="w-full h-44"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-4 border-t border-white/10 text-xs">
                    <div>
                      <div className="text-white/45">{isKo ? "활동일" : "Active"}</div>
                      <div className="font-mono-tabular font-medium mt-0.5">{recap.activity.activeDays}d</div>
                    </div>
                    <div>
                      <div className="text-white/45">{isKo ? "주력 모델" : "Top model"}</div>
                      <div className="font-medium mt-0.5 truncate">
                        {(topModel?.name ?? "AI").replace(/^Claude\s+/i, "")}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-white/45">{hasHours ? (isKo ? "피크 시간" : "Peak") : (isKo ? "연속" : "Streak")}</div>
                      <div className="font-mono-tabular font-medium mt-0.5">
                        {hasHours ? hourSummary!.peakLabel : `${recap.activity.longestStreakDays}d`}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Left / Right Tap Areas */}
            <button
              type="button"
              aria-label="Previous slide"
              onClick={() => setSlideIdx((i) => (i - 1 + slides.length) % slides.length)}
              className="absolute inset-y-20 left-0 w-1/3 z-20 bg-transparent border-0 cursor-pointer"
            />
            <button
              type="button"
              aria-label="Next slide"
              onClick={() => setSlideIdx((i) => (i + 1) % slides.length)}
              className="absolute inset-y-20 right-0 w-2/3 z-20 bg-transparent border-0 cursor-pointer"
            />
          </div>

          {/* Single Control Row Underneath */}
          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => setSlideIdx((i) => (i - 1 + slides.length) % slides.length)}
              className="w-9 h-9 rounded-lg border border-white/15 bg-transparent text-white/75 hover:text-white cursor-pointer"
            >
              ←
            </button>

            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="px-5 h-9 rounded-lg bg-white text-black font-medium border-0 cursor-pointer hover:bg-white/90"
            >
              {isKo ? "인스타 공유 / 저장" : "Share / Save"}
            </button>

            <button
              type="button"
              onClick={() => setSlideIdx((i) => (i + 1) % slides.length)}
              className="w-9 h-9 rounded-lg border border-white/15 bg-transparent text-white/75 hover:text-white cursor-pointer"
            >
              →
            </button>
          </div>
        </div>
      </main>

      {/* Compact Share Sheet */}
      {shareOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShareOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#0E0E11] p-5 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-sm">{isKo ? "스토리 저장 / 공유" : "Share Story"}</span>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                className="text-white/50 hover:text-white bg-transparent border-0 cursor-pointer"
              >
                {isKo ? "닫기" : "Close"}
              </button>
            </div>

            <div className="flex justify-center">
              <div
                className={`aspect-[9/16] w-48 rounded-xl border border-white/15 overflow-hidden ${
                  preset === "sticker" ? "checker-bg" : ""
                }`}
              >
                <canvas ref={exportCanvasRef} className="w-full h-full block" />
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5 text-xs">
              {(
                [
                  ["dark", "Dark"],
                  ["light", "Light"],
                  ["sticker", isKo ? "투명" : "Sticker"],
                  ["photo", isKo ? "사진" : "Photo"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPreset(id)}
                  className={`py-2 rounded-md border cursor-pointer ${
                    preset === id
                      ? "border-white bg-white text-black font-medium"
                      : "border-white/15 bg-transparent text-white/65 hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {preset === "photo" && (
              <label className="block text-center py-2 rounded-md border border-white/20 text-xs text-white/80 hover:border-white/45 cursor-pointer">
                {isKo ? "내 사진 선택하기" : "Choose your photo"}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handlePhotoSelect(e.target.files?.[0])}
                  className="hidden"
                />
              </label>
            )}

            <div className="space-y-2 text-xs">
              <button
                type="button"
                onClick={() => void handleShareOrSave()}
                className="w-full py-2.5 rounded-md bg-white text-black font-semibold border-0 cursor-pointer hover:bg-white/90"
              >
                {isKo ? "이미지 저장 / 공유" : "Save / Share Image"}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyImage()}
                  className="py-2 rounded-md border border-white/15 bg-transparent text-white/80 hover:text-white cursor-pointer"
                >
                  {isKo ? "이미지 복사" : "Copy Image"}
                </button>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="py-2 rounded-md border border-white/15 bg-transparent text-white/80 hover:text-white cursor-pointer"
                >
                  {isKo ? "링크 복사" : "Copy Link"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-3.5 py-2 rounded-md bg-white text-black text-xs font-medium shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  );
}
