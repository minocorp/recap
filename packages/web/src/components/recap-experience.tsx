"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  buildRecapViewModel,
  formatCompactNumber,
  sanitizeHandle,
  type Locale,
  type RecapData,
  type RecapVisibility,
} from "@minocorp/recap-schema";
import { DARK_CHART_THEME, HoursCanvas, TimelineCanvas } from "./charts";
import {
  renderShareCanvas,
  type PhotoAlign,
  type ShareBg,
  type ShareMode,
  type ShareRatio,
  type ShareSlideKind,
  type StickerInk,
} from "./share-renderer";

type SharePreset = "dark" | "light" | "sticker" | "photo";
type ShareTarget = "story-summary" | "story-current" | "wide";

interface RecapExperienceProps {
  recap: RecapData;
  recapId?: string;
  shareUrl?: string;
  isDemo?: boolean;
  onResetLocal?: () => void;
}

export function RecapExperience({
  recap: initialRecap,
  recapId,
  shareUrl,
  isDemo = false,
  onResetLocal,
}: RecapExperienceProps) {
  const router = useRouter();
  const [recap, setRecap] = useState<RecapData>(initialRecap);
  const [locale, setLocale] = useState<Locale>(initialRecap.locale ?? "ko");
  const [slideIdx, setSlideIdx] = useState(0);
  const [hoverTimelineIdx, setHoverTimelineIdx] = useState(-1);
  const [hoverHourIdx, setHoverHourIdx] = useState(-1);
  const [showMethodInfo, setShowMethodInfo] = useState(false);

  // Owner manage state (#manage=<token>)
  const [manageToken, setManageToken] = useState<string | null>(null);
  const [savingManage, setSavingManage] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [draftHandle, setDraftHandle] = useState(initialRecap.profile.handle);
  const [draftObs, setDraftObs] = useState(initialRecap.narrative?.observation ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [publishingLocal, setPublishingLocal] = useState(false);

  // Share Studio state
  const [shareOpen, setShareOpen] = useState(false);
  const [shareTarget, setShareTarget] = useState<ShareTarget>("story-summary");
  const [preset, setPreset] = useState<SharePreset>("dark");
  const [stickerInk, setStickerInk] = useState<StickerInk>("white");
  const [photoAlign, setPhotoAlign] = useState<PhotoAlign>("bottom");
  const [photoImg, setPhotoImg] = useState<HTMLImageElement | null>(null);
  const [exportShowCost, setExportShowCost] = useState(initialRecap.visibility.showCost);
  const [exportShowHandle, setExportShowHandle] = useState(true);
  const [exportWatermark, setExportWatermark] = useState(true);

  const [toast, setToast] = useState<string | null>(null);
  const exportCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    setRecap(initialRecap);
    setDraftHandle(initialRecap.profile.handle);
    setDraftObs(initialRecap.narrative?.observation ?? "");
    setExportShowCost(initialRecap.visibility.showCost);
  }, [initialRecap]);

  // Extract #manage=<token> from URL hash, store in sessionStorage, strip from address bar
  useEffect(() => {
    if (!recapId || typeof window === "undefined") return;
    const storageKey = `recap_manage:${recapId}`;
    const hash = window.location.hash;
    const match = /manage=([a-zA-Z0-9_-]{16,})/.exec(hash);
    if (match?.[1]) {
      const token = match[1];
      try {
        sessionStorage.setItem(storageKey, token);
      } catch {
        // ignore storage quota errors
      }
      setManageToken(token);
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      return;
    }
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved) setManageToken(saved);
    } catch {
      // ignore
    }
  }, [recapId]);

  // Cleanup photo objectURL on unmount
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  const isKo = locale === "ko";
  const isOwner = Boolean(recapId && manageToken);
  const isLocal = !recapId && !isDemo;

  const vm = useMemo(() => buildRecapViewModel(recap, locale), [recap, locale]);

  const slides = useMemo(() => {
    const arr: Array<"scale" | "timeline" | "hours" | "focus" | "summary"> = ["scale", "timeline"];
    if (vm.showHours) arr.push("hours");
    arr.push("focus", "summary");
    return arr;
  }, [vm.showHours]);

  const safeIdx = slideIdx >= slides.length ? 0 : slideIdx;
  const activeSlide = slides[safeIdx] ?? "scale";

  const goPrev = () => {
    setHoverTimelineIdx(-1);
    setHoverHourIdx(-1);
    setSlideIdx((i) => (i - 1 + slides.length) % slides.length);
  };
  const goNext = () => {
    setHoverTimelineIdx(-1);
    setHoverHourIdx(-1);
    setSlideIdx((i) => (i + 1) % slides.length);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (editOpen) {
        if (e.key === "Escape") setEditOpen(false);
        return;
      }
      if (shareOpen) {
        if (e.key === "Escape") setShareOpen(false);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shareOpen, editOpen, slides.length]);

  useEffect(() => {
    if (!shareOpen || !exportCanvasRef.current) return;
    let cancelled = false;
    const draw = async () => {
      if (typeof document !== "undefined" && document.fonts?.ready) {
        await document.fonts.ready.catch(() => {});
      }
      if (cancelled || !exportCanvasRef.current) return;
      const ratio: ShareRatio = shareTarget === "wide" ? "wide" : "story";
      const slide: ShareSlideKind = shareTarget === "story-current" ? activeSlide : "summary";
      const mode: ShareMode = preset === "sticker" ? "sticker" : preset === "photo" ? "photo" : "poster";
      const bg: ShareBg = preset === "light" ? "light" : "dark";
      renderShareCanvas(
        exportCanvasRef.current,
        recap,
        { ...recap.visibility, showCost: exportShowCost },
        locale,
        {
          ratio,
          slide,
          mode,
          bg,
          ink: stickerInk,
          photoAlign,
          photoImg,
          showHandle: exportShowHandle,
          showWatermark: exportWatermark,
        },
      );
    };
    void draw();
    return () => {
      cancelled = true;
    };
  }, [
    shareOpen,
    shareTarget,
    activeSlide,
    preset,
    stickerInk,
    photoAlign,
    photoImg,
    exportShowCost,
    exportShowHandle,
    exportWatermark,
    recap,
    locale,
  ]);

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2200);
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
    const safeHandle = sanitizeHandle(recap.profile.handle).replace(/[^a-zA-Z0-9._-]/g, "recap");
    const suffix = shareTarget === "wide" ? "wide" : preset;
    const filename = `recap-${recap.year}-${safeHandle}-${suffix}.png`;
    const blob = await getPngBlob();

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

    const a = document.createElement("a");
    a.download = filename;
    a.href = c.toDataURL("image/png");
    a.click();
    notify(
      shareTarget === "wide"
        ? isKo
          ? "1600×900 PNG 저장됨"
          : "Saved 1600×900 PNG"
        : isKo
          ? "1080×1920 PNG 저장됨"
          : "Saved 1080×1920 PNG",
    );
  };

  const handleCopyImage = async () => {
    const blob = await getPngBlob();
    try {
      if (blob && navigator.clipboard && typeof window.ClipboardItem !== "undefined") {
        await navigator.clipboard.write([new window.ClipboardItem({ "image/png": blob })]);
        notify(
          preset === "sticker"
            ? isKo
              ? "투명 스티커 복사됨 — 인스타 스토리 텍스트 창에 붙여넣으세요"
              : "Sticker copied — paste inside Instagram Story"
            : isKo
              ? "이미지 복사됨"
              : "Image copied",
        );
        return;
      }
    } catch {
      // fall through
    }
    notify(isKo ? "이 브라우저에서는 저장 버튼을 사용해주세요" : "Use Save PNG on this browser");
  };

  const handleCopyLink = () => {
    const target =
      shareUrl ||
      (typeof window !== "undefined" ? `${window.location.origin}${window.location.pathname}` : "");
    if (target) {
      navigator.clipboard?.writeText(target).catch(() => {});
      notify(isKo ? "공유 링크 복사됨" : "Share link copied");
    }
  };

  const handlePhotoSelect = (file: File | undefined) => {
    if (!file) return;
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    const img = new Image();
    img.onload = () => {
      setPhotoImg(img);
      setPreset("photo");
    };
    img.src = url;
  };

  const patchRecap = async (payload: {
    visibility?: RecapVisibility;
    profile?: { handle: string };
    narrative?: { observation: string; observationEn?: string } | null;
  }) => {
    if (!recapId || !manageToken) return false;
    setSavingManage(true);
    try {
      const res = await fetch(`/api/recaps/${encodeURIComponent(recapId)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${manageToken}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        notify(isKo ? "저장에 실패했습니다" : "Failed to save changes");
        return false;
      }
      const body = (await res.json()) as { data: RecapData };
      setRecap(body.data);
      setExportShowCost(body.data.visibility.showCost);
      notify(isKo ? "변경 사항이 저장되었습니다" : "Changes saved");
      return true;
    } catch {
      notify(isKo ? "네트워크 오류가 발생했습니다" : "Network error");
      return false;
    } finally {
      setSavingManage(false);
    }
  };

  const handleToggleVisibility = async (key: keyof RecapVisibility) => {
    const nextVis: RecapVisibility = {
      ...recap.visibility,
      [key]: !recap.visibility[key],
    };
    await patchRecap({ visibility: nextVis });
  };

  const handleSaveEdit = async () => {
    const cleaned = sanitizeHandle(draftHandle);
    const trimmedObs = draftObs.trim();
    const ok = await patchRecap({
      profile: { handle: cleaned },
      narrative: trimmedObs
        ? {
            observation: trimmedObs,
            ...(recap.narrative?.observationEn ? { observationEn: recap.narrative.observationEn } : {}),
          }
        : null,
    });
    if (ok) setEditOpen(false);
  };

  const handleDelete = async () => {
    if (!recapId || !manageToken) return;
    setSavingManage(true);
    try {
      const res = await fetch(`/api/recaps/${encodeURIComponent(recapId)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${manageToken}` },
      });
      if (!res.ok) {
        notify(isKo ? "삭제에 실패했습니다" : "Failed to delete");
        return;
      }
      try {
        sessionStorage.removeItem(`recap_manage:${recapId}`);
      } catch {
        // ignore
      }
      router.push("/");
    } finally {
      setSavingManage(false);
    }
  };

  const handlePublishLocal = async () => {
    setPublishingLocal(true);
    try {
      const res = await fetch("/api/recaps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(recap),
      });
      if (!res.ok) {
        notify(isKo ? "게시에 실패했습니다" : "Failed to publish");
        return;
      }
      const body = (await res.json()) as { manageUrl: string };
      window.location.href = body.manageUrl;
    } catch {
      notify(isKo ? "네트워크 오류가 발생했습니다" : "Network error");
    } finally {
      setPublishingLocal(false);
    }
  };

  const activeTimelineBucket =
    hoverTimelineIdx >= 0 ? vm.timeline.buckets[hoverTimelineIdx] ?? null : null;

  const totalHourWeight = useMemo(
    () => (recap.activity.byHour ? recap.activity.byHour.reduce((a, b) => a + b, 0) : 0),
    [recap.activity.byHour],
  );

  return (
    <div className="min-h-[100dvh] bg-[#09090B] text-white flex flex-col">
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
            className="px-2 py-0.5 rounded border border-white/15 text-white/70 hover:text-white bg-transparent cursor-pointer font-mono-tabular"
          >
            {locale.toUpperCase()}
          </button>
        </div>
      </header>

      {/* Centered 9:16 Story Stage */}
      <main className="flex-1 flex flex-col items-center justify-center px-5 py-4 pb-8">
        <div className="w-full max-w-[380px] space-y-3.5">
          <div
            className="aspect-[9/16] w-full rounded-2xl border border-white/12 bg-[#0D0D10] relative overflow-hidden flex flex-col justify-between select-none"
            onTouchStart={(e) => {
              const t = e.touches[0];
              if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
            }}
            onTouchEnd={(e) => {
              const start = touchStartRef.current;
              const t = e.changedTouches[0];
              touchStartRef.current = null;
              if (!start || !t) return;
              const dx = t.clientX - start.x;
              const dy = t.clientY - start.y;
              if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
                if (dx < 0) goNext();
                else goPrev();
              }
            }}
          >
            {/* Progress + Top Row */}
            <div className="px-6 pt-5 z-20 space-y-3">
              <div className="flex gap-1.5">
                {slides.map((s, idx) => (
                  <div
                    key={s}
                    className="flex-1 h-[2px] transition-opacity"
                    style={{
                      backgroundColor: idx <= safeIdx ? "#FFFFFF" : "rgba(255,255,255,0.14)",
                      opacity: idx < safeIdx ? 0.45 : 1,
                    }}
                  />
                ))}
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-white/85 truncate max-w-[65%]">@{vm.handle}</span>
                <span className="font-mono-tabular text-white/45">
                  {vm.year} · {safeIdx + 1}/{slides.length}
                </span>
              </div>
            </div>

            {/* Active Slide Body */}
            <div className="flex-1 px-6 py-4 flex flex-col justify-between relative z-10">
              {activeSlide === "scale" && (
                <div className="flex flex-col justify-between h-full py-3">
                  <div className="flex items-center justify-between text-xs text-white/45">
                    <span>{vm.dateSpan}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowMethodInfo((v) => !v);
                      }}
                      className="relative z-30 text-white/40 hover:text-white/80 bg-transparent border-0 cursor-pointer px-1 text-xs"
                      aria-label="Methodology info"
                    >
                      ⓘ
                    </button>
                  </div>

                  {showMethodInfo && (
                    <div className="relative z-30 text-[11px] text-white/70 bg-white/[0.06] border border-white/10 rounded-lg px-3 py-2 leading-relaxed">
                      <div>{vm.methodologyNote || (isKo ? "로컬 로그 집계" : "Local log aggregation")}</div>
                      {vm.sources.length > 0 && (
                        <div className="text-white/45 mt-0.5 truncate">
                          {isKo ? "소스: " : "Sources: "}
                          {vm.sources.join(", ")}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="my-auto space-y-3">
                    <div className="font-semibold tracking-tight tabular-nums leading-none text-[66px]">
                      {vm.totalTokensCompact}
                    </div>
                    <div className="text-sm font-medium">
                      {isKo ? `${vm.year}년 AI와 오간 토큰` : `Tokens exchanged with AI in ${vm.year}`}
                    </div>
                    <p className="text-sm text-white/52 leading-relaxed">{vm.metaphor}</p>
                  </div>

                  <div className={`grid ${vm.showCost ? "grid-cols-2" : "grid-cols-1"} gap-4 pt-4 border-t border-white/10`}>
                    <div>
                      <div className="text-xs text-white/45">{isKo ? "활동일" : "Active days"}</div>
                      <div className="font-mono-tabular text-xl font-medium mt-1">
                        {recap.activity.activeDays}
                        <span className="text-xs text-white/45 ml-1">/ {vm.timeline.spanDays}</span>
                      </div>
                    </div>
                    {vm.showCost && (
                      <div className="text-right">
                        <div className="text-xs text-white/45">{isKo ? "API 정가 환산" : "API value"}</div>
                        <div className="font-mono-tabular text-xl font-medium mt-1">
                          {vm.apiValueFormatted}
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
                      {vm.timeline.mode === "daily"
                        ? isKo
                          ? `${vm.timeline.spanDays}일 활동 추이`
                          : `${vm.timeline.spanDays}-day activity`
                        : vm.timeline.legend.length > 1
                          ? isKo
                            ? "월별 에이전트 변화"
                            : "Monthly agent shift"
                          : isKo
                            ? "월별 사용 추이"
                            : "Monthly volume"}
                    </div>
                    <div className="text-2xl font-semibold tracking-tight mt-1">{vm.topModelName}</div>
                    {vm.topModelShare !== null && (
                      <div className="text-xs text-white/45 mt-1">
                        {isKo
                          ? `가장 많이 사용한 모델 (${vm.topModelShare}%)`
                          : `Primary model (${vm.topModelShare}%)`}
                      </div>
                    )}
                  </div>

                  <div className="my-auto py-1 relative z-30">
                    <div className="h-5 text-[11px] font-mono-tabular text-white/65 truncate mb-1">
                      {activeTimelineBucket ? (
                        <span>
                          {isKo ? activeTimelineBucket.labelKo : activeTimelineBucket.labelEn} ·{" "}
                          <span className="text-white">{formatCompactNumber(activeTimelineBucket.total)}</span>
                          {activeTimelineBucket.stacks.length > 0 && (
                            <span className="text-white/45">
                              {" "}
                              (
                              {activeTimelineBucket.stacks
                                .slice(0, 2)
                                .map((s) => `${s.name} ${formatCompactNumber(s.value)}`)
                                .join(" · ")}
                              )
                            </span>
                          )}
                        </span>
                      ) : (
                        <span className="text-white/30">
                          {isKo ? "막대를 눌러 상세 수치를 확인하세요" : "Tap or hover a bar to inspect"}
                        </span>
                      )}
                    </div>
                    <TimelineCanvas
                      timeline={vm.timeline}
                      locale={locale}
                      theme={DARK_CHART_THEME}
                      compactLabels
                      hoverIndex={hoverTimelineIdx}
                      onHoverChange={setHoverTimelineIdx}
                      width={560}
                      height={240}
                      className="w-full h-44 cursor-crosshair"
                    />
                  </div>

                  <div className="space-y-2 pt-3 border-t border-white/10 text-xs">
                    {vm.timeline.legend.map((item) => (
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

              {activeSlide === "hours" && vm.hourSummary && recap.activity.byHour && (
                <div className="flex flex-col justify-between h-full py-3">
                  <div>
                    <div className="text-xs text-white/45">{isKo ? "가장 집중한 시간" : "Peak focus hour"}</div>
                    <div className="flex items-baseline gap-3 mt-1.5">
                      <span className="font-semibold tracking-tight tabular-nums leading-none text-[58px]">
                        {vm.hourSummary.peakLabel}
                      </span>
                      <span className="text-sm font-medium text-[#E07A5F]">
                        {isKo ? vm.hourSummary.peakPeriodKo : vm.hourSummary.peakPeriodEn}
                      </span>
                    </div>
                  </div>

                  <div className="my-auto py-1 relative z-30">
                    <div className="h-5 text-[11px] font-mono-tabular text-white/65 mb-1">
                      {hoverHourIdx >= 0 && totalHourWeight > 0 ? (
                        <span>
                          {String(hoverHourIdx).padStart(2, "0")}:00 ·{" "}
                          <span className="text-white">
                            {(((recap.activity.byHour[hoverHourIdx] ?? 0) / totalHourWeight) * 100).toFixed(1)}%
                          </span>
                        </span>
                      ) : (
                        <span className="text-white/30">
                          {isKo ? "시간대 막대를 눌러 비율 확인" : "Tap or hover an hour"}
                        </span>
                      )}
                    </div>
                    <HoursCanvas
                      byHour={recap.activity.byHour}
                      theme={DARK_CHART_THEME}
                      hoverIndex={hoverHourIdx}
                      onHoverChange={setHoverHourIdx}
                      width={560}
                      height={200}
                      className="w-full h-40 cursor-crosshair"
                    />
                  </div>

                  <div className="grid grid-cols-4 gap-2 pt-4 border-t border-white/10 text-xs">
                    {vm.hourSummary.quadrants.map((q) => (
                      <div key={q.key}>
                        <div className="text-white/45">{isKo ? q.ko : q.en}</div>
                        <div className="font-mono-tabular font-medium mt-1">{q.pct}%</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeSlide === "focus" && (
                <div className="flex flex-col justify-between h-full py-3">
                  <div className="space-y-3.5">
                    <div className="text-xs text-white/45">{isKo ? "작업 패턴 요약" : "Work pattern"}</div>
                    <p className="text-lg leading-relaxed">{vm.observation}</p>
                  </div>

                  {vm.showFocusAreas ? (
                    <div className="space-y-3 pt-4 border-t border-white/10">
                      <div className="text-xs text-white/45">{isKo ? "주요 작업 영역" : "Primary focus areas"}</div>
                      {vm.focusAreas.slice(0, 4).map((d) => (
                        <div key={d.label} className="space-y-1.5">
                          <div className="flex justify-between gap-3 text-xs">
                            <span className="truncate font-medium">{d.label}</span>
                            <span className="font-mono-tabular text-white/50 shrink-0">{d.share}%</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                            <div className="h-full rounded-full bg-white/80" style={{ width: `${Math.min(100, d.share)}%` }} />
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
                        {vm.totalTokensCompact}
                      </div>
                      <div className="text-xs text-white/45 mt-1.5">
                        {isKo ? `${vm.year} 총 토큰` : `${vm.year} total tokens`}
                      </div>
                    </div>
                    {vm.showCost && (
                      <div className="text-right">
                        <div className="font-mono-tabular text-lg font-medium">{vm.apiValueFormatted}</div>
                        <div className="text-xs text-white/45 mt-0.5">{isKo ? "API 환산" : "API value"}</div>
                      </div>
                    )}
                  </div>

                  <div className="my-auto py-2">
                    <TimelineCanvas
                      timeline={vm.timeline}
                      locale={locale}
                      theme={DARK_CHART_THEME}
                      compactLabels
                      width={560}
                      height={210}
                      className="w-full h-40"
                    />
                  </div>

                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/10 text-xs">
                      <div>
                        <div className="text-white/45">{isKo ? "활동일" : "Active"}</div>
                        <div className="font-mono-tabular font-medium mt-0.5">{recap.activity.activeDays}d</div>
                      </div>
                      <div>
                        <div className="text-white/45">{isKo ? "주력 모델" : "Top model"}</div>
                        <div className="font-medium mt-0.5 truncate">{vm.topModelShortName}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-white/45">
                          {vm.showHours ? (isKo ? "피크 시간" : "Peak") : isKo ? "연속" : "Streak"}
                        </div>
                        <div className="font-mono-tabular font-medium mt-0.5">
                          {vm.showHours ? vm.hourSummary!.peakLabel : `${recap.activity.longestStreakDays}d`}
                        </div>
                      </div>
                    </div>

                    {!isOwner && !isLocal && (
                      <Link
                        href="/"
                        className="relative z-30 block w-full py-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-center text-xs font-medium text-white"
                      >
                        {isKo ? `내 ${vm.year} Recap 만들기 →` : `Build your ${vm.year} Recap →`}
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Left / Right Tap Areas (outside interactive chart z-30) */}
            <button
              type="button"
              aria-label="Previous slide"
              onClick={goPrev}
              className="absolute inset-y-16 left-0 w-1/3 z-20 bg-transparent border-0 cursor-pointer"
            />
            <button
              type="button"
              aria-label="Next slide"
              onClick={goNext}
              className="absolute inset-y-16 right-0 w-2/3 z-20 bg-transparent border-0 cursor-pointer"
            />
          </div>

          {/* Primary Control Row */}
          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous"
              className="w-9 h-9 rounded-lg border border-white/15 bg-transparent text-white/75 hover:text-white cursor-pointer"
            >
              ←
            </button>

            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="px-5 h-9 rounded-lg bg-white text-black font-medium border-0 cursor-pointer hover:bg-white/90"
            >
              {isKo ? "공유 / PNG 저장" : "Share / Save PNG"}
            </button>

            <button
              type="button"
              onClick={goNext}
              aria-label="Next"
              className="w-9 h-9 rounded-lg border border-white/15 bg-transparent text-white/75 hover:text-white cursor-pointer"
            >
              →
            </button>
          </div>

          {/* Local Preview -> 1-Click Publish Bar */}
          {isLocal && (
            <div className="rounded-xl border border-white/12 bg-white/[0.03] px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
              <span className="text-white/55">
                {isKo ? "로컬 미리보기 · 서버 미전송" : "Local preview · not uploaded"}
              </span>
              <button
                type="button"
                disabled={publishingLocal}
                onClick={() => void handlePublishLocal()}
                className="px-3 py-1.5 rounded-md bg-white/12 hover:bg-white/20 text-white font-medium border-0 cursor-pointer disabled:opacity-50"
              >
                {publishingLocal
                  ? isKo
                    ? "게시 중..."
                    : "Publishing..."
                  : isKo
                    ? "공유 링크 만들기"
                    : "Publish link"}
              </button>
            </div>
          )}

          {/* Owner Manage Bar (#manage=<token>) */}
          {isOwner && (
            <div className="rounded-xl border border-white/12 bg-white/[0.03] p-3 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-white/55 font-medium">
                  {isKo ? "내 리캡 관리" : "Manage recap"}
                </span>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setEditOpen((v) => !v)}
                    className="text-white/70 hover:text-white bg-transparent border-0 cursor-pointer p-0"
                  >
                    {isKo ? "문구 편집" : "Edit"}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="text-white/70 hover:text-white bg-transparent border-0 cursor-pointer p-0"
                  >
                    {isKo ? "링크 복사" : "Copy link"}
                  </button>
                  {!confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="text-[#E07A5F]/80 hover:text-[#E07A5F] bg-transparent border-0 cursor-pointer p-0"
                    >
                      {isKo ? "삭제" : "Delete"}
                    </button>
                  ) : (
                    <span className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={savingManage}
                        onClick={() => void handleDelete()}
                        className="text-[#E07A5F] font-semibold bg-transparent border-0 cursor-pointer p-0"
                      >
                        {isKo ? "확인" : "Confirm"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="text-white/45 bg-transparent border-0 cursor-pointer p-0"
                      >
                        {isKo ? "취소" : "Cancel"}
                      </button>
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ["showCost", isKo ? "금액" : "Cost"],
                    ["showHours", isKo ? "시간대" : "Hours"],
                    ["showFocusAreas", isKo ? "작업영역" : "Focus"],
                  ] as const
                ).map(([key, label]) => {
                  const active = recap.visibility[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={savingManage}
                      onClick={() => void handleToggleVisibility(key)}
                      className={`py-1.5 rounded-md border text-[11px] cursor-pointer disabled:opacity-50 ${
                        active
                          ? "border-white/30 bg-white/10 text-white"
                          : "border-white/10 bg-transparent text-white/40"
                      }`}
                    >
                      {active ? "✓ " : ""}
                      {label}
                    </button>
                  );
                })}
              </div>

              {editOpen && (
                <div className="pt-2 border-t border-white/10 space-y-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] text-white/50 block">
                      {isKo ? "핸들 (@ 제외)" : "Handle"}
                    </label>
                    <input
                      type="text"
                      value={draftHandle}
                      maxLength={32}
                      onChange={(e) => setDraftHandle(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-md bg-black/50 border border-white/15 text-xs text-white focus:outline-none focus:border-white/45"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-white/50 block">
                      {isKo ? "작업 패턴 한 줄 요약" : "Work pattern observation"}
                    </label>
                    <textarea
                      rows={2}
                      value={draftObs}
                      maxLength={500}
                      onChange={(e) => setDraftObs(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-md bg-black/50 border border-white/15 text-xs text-white focus:outline-none focus:border-white/45 resize-none"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditOpen(false)}
                      className="px-3 py-1.5 rounded-md border border-white/15 bg-transparent text-white/65 cursor-pointer"
                    >
                      {isKo ? "취소" : "Cancel"}
                    </button>
                    <button
                      type="button"
                      disabled={savingManage}
                      onClick={() => void handleSaveEdit()}
                      className="px-3 py-1.5 rounded-md bg-white text-black font-medium border-0 cursor-pointer disabled:opacity-50"
                    >
                      {isKo ? "저장" : "Save"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Upgraded Share Studio Modal */}
      {shareOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setShareOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#0E0E11] p-5 space-y-4 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-sm">{isKo ? "공유 / PNG 저장" : "Share Studio"}</span>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                className="text-white/50 hover:text-white bg-transparent border-0 cursor-pointer"
              >
                {isKo ? "닫기" : "Close"}
              </button>
            </div>

            {/* Format / Target Selector */}
            <div className="grid grid-cols-3 gap-1.5 text-[11px]">
              {(
                [
                  ["story-summary", isKo ? "9:16 종합" : "9:16 Summary"],
                  ["story-current", isKo ? "9:16 현재카드" : "9:16 Current"],
                  ["wide", isKo ? "16:9 X·슬랙" : "16:9 Wide"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setShareTarget(id)}
                  className={`py-1.5 rounded-md border cursor-pointer ${
                    shareTarget === id
                      ? "border-white/50 bg-white/15 text-white font-medium"
                      : "border-white/10 bg-transparent text-white/55 hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Live Canvas Preview */}
            <div className="flex justify-center">
              <div
                className={`${
                  shareTarget === "wide" ? "aspect-[16/9] w-full" : "aspect-[9/16] w-44"
                } rounded-xl border border-white/15 overflow-hidden ${
                  preset === "sticker" ? "checker-bg" : ""
                }`}
              >
                <canvas ref={exportCanvasRef} className="w-full h-full block" />
              </div>
            </div>

            {/* Style Presets */}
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
                  className={`py-1.5 rounded-md border cursor-pointer ${
                    preset === id
                      ? "border-white bg-white text-black font-medium"
                      : "border-white/15 bg-transparent text-white/65 hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Contextual sub-controls */}
            {preset === "sticker" && (
              <div className="space-y-1.5">
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setStickerInk("white")}
                    className={`py-1.5 rounded-md border cursor-pointer ${
                      stickerInk === "white"
                        ? "border-white/50 bg-white/15 text-white"
                        : "border-white/10 bg-transparent text-white/55"
                    }`}
                  >
                    {isKo ? "흰색 잉크 (어두운 사진용)" : "White ink"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStickerInk("black")}
                    className={`py-1.5 rounded-md border cursor-pointer ${
                      stickerInk === "black"
                        ? "border-white/50 bg-white/15 text-white"
                        : "border-white/10 bg-transparent text-white/55"
                    }`}
                  >
                    {isKo ? "검정 잉크 (밝은 사진용)" : "Black ink"}
                  </button>
                </div>
                <p className="text-[11px] text-white/45 text-center">
                  {isKo
                    ? "이미지 복사 후 인스타 스토리 텍스트 창에 붙여넣으면 스티커로 얹혀집니다."
                    : "Copy image and paste in Instagram Story to overlay as a sticker."}
                </p>
              </div>
            )}

            {preset === "photo" && (
              <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                <label className="col-span-1 text-center py-1.5 rounded-md border border-white/20 text-white/85 hover:border-white/45 cursor-pointer">
                  {isKo ? "사진 선택" : "Photo"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePhotoSelect(e.target.files?.[0])}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setPhotoAlign("bottom")}
                  className={`py-1.5 rounded-md border cursor-pointer ${
                    photoAlign === "bottom"
                      ? "border-white/50 bg-white/15 text-white"
                      : "border-white/10 bg-transparent text-white/55"
                  }`}
                >
                  {isKo ? "하단 배치" : "Bottom"}
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoAlign("top")}
                  className={`py-1.5 rounded-md border cursor-pointer ${
                    photoAlign === "top"
                      ? "border-white/50 bg-white/15 text-white"
                      : "border-white/10 bg-transparent text-white/55"
                  }`}
                >
                  {isKo ? "상단 배치" : "Top"}
                </button>
              </div>
            )}

            {/* Quick export-only toggles */}
            <div className="flex items-center justify-between gap-2 text-[11px] text-white/60 pt-0.5">
              {recap.tokens.estimatedApiCostUsd !== undefined && (
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={exportShowCost}
                    onChange={(e) => setExportShowCost(e.target.checked)}
                    className="accent-white"
                  />
                  {isKo ? "금액" : "Cost"}
                </label>
              )}
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={exportShowHandle}
                  onChange={(e) => setExportShowHandle(e.target.checked)}
                  className="accent-white"
                />
                @handle
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={exportWatermark}
                  onChange={(e) => setExportWatermark(e.target.checked)}
                  className="accent-white"
                />
                {isKo ? "워터마크" : "Watermark"}
              </label>
            </div>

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
