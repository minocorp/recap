"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  DEMO_PROFILES,
  RecapSchema,
  buildTimelineView,
  formatCompactNumber,
  formatUsd,
  type Locale,
} from "@minocorp/recap-schema";
import { DARK_CHART_THEME, TimelineCanvas } from "./charts";
import { UI_COPY } from "@/lib/i18n";

export function LandingClient({ origin }: { origin: string }) {
  const router = useRouter();
  const [locale, setLocale] = useState<Locale>("ko");
  const [copied, setCopied] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const t = UI_COPY[locale];
  const sample = DEMO_PROFILES.typical;
  const timeline = useMemo(() => buildTimelineView(sample, locale), [sample, locale]);

  const skillUrl = `${origin}/SKILL.md`;
  const promptText =
    locale === "ko"
      ? `${skillUrl} 읽고 내 2026 Recap 만들어줘`
      : `Read ${skillUrl} and build my 2026 Recap`;

  const handleCopy = () => {
    navigator.clipboard?.writeText(promptText).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const loadJsonFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const text = await file.text();
      const parsed = RecapSchema.safeParse(JSON.parse(text));
      if (!parsed.success) {
        setError(t.landingInvalidJson);
        return;
      }
      sessionStorage.setItem("recap_local_preview", JSON.stringify(parsed.data));
      router.push("/preview");
    } catch {
      setError(t.landingInvalidJson);
    }
  };

  return (
    <div
      className="min-h-screen bg-[#09090B] text-white"
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        void loadJsonFile(e.dataTransfer.files?.[0]);
      }}
    >
      {/* Clean Header */}
      <header className="border-b border-white/10">
        <div className="max-w-6xl mx-auto px-5 h-14 flex items-center justify-between text-xs">
          <span className="text-sm font-semibold tracking-tight">Recap</span>
          <div className="flex items-center gap-5">
            <Link href="/SKILL.md" className="font-mono-tabular text-white/60 hover:text-white">
              SKILL.md
            </Link>
            <Link href="/demo/typical" className="text-white/60 hover:text-white">
              Demo
            </Link>
            <button
              type="button"
              onClick={() => setLocale((l) => (l === "ko" ? "en" : "ko"))}
              className="px-2 py-1 rounded border border-white/15 bg-transparent text-white/80 cursor-pointer font-mono-tabular"
            >
              {locale.toUpperCase()}
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Hero */}
      <main className="max-w-6xl mx-auto px-5 py-14 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-14 items-center">
          <div className="lg:col-span-7 space-y-8">
            <div className="space-y-4">
              <div className="font-mono-tabular text-xs text-white/45">2026</div>
              <h1 className="text-4xl sm:text-6xl font-semibold tracking-tight leading-[1.08]">
                {t.landingHeadline1}
                <br />
                {t.landingHeadline2}
              </h1>
              <p className="text-sm sm:text-base text-white/55 leading-relaxed max-w-lg">{t.landingSub}</p>
            </div>

            {/* One-Line Agent Prompt */}
            <div className="space-y-2.5">
              <div className="text-xs text-white/45">{t.landingPromptLabel}</div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border border-white/15 bg-white/[0.03]">
                <code className="font-mono-tabular text-xs text-white/90 break-all">{promptText}</code>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-4 py-2 rounded bg-white text-black font-medium text-xs shrink-0 border-0 cursor-pointer hover:bg-white/90"
                >
                  {copied ? t.landingCopied : t.landingCopy}
                </button>
              </div>
            </div>

            {/* Primary Links & Local JSON Preview */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <Link
                  href="/demo/typical"
                  className="px-4 py-2.5 rounded border border-white/25 text-white hover:bg-white hover:text-black transition-colors font-medium"
                >
                  {t.landingDemo} →
                </Link>
                <label className="px-4 py-2.5 rounded border border-white/15 text-white/75 hover:text-white hover:border-white/35 cursor-pointer transition-colors">
                  {t.landingLocalJson}
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={(e) => void loadJsonFile(e.target.files?.[0])}
                    className="hidden"
                  />
                </label>
              </div>
              <p className="text-xs text-white/40">{t.landingDropHint}</p>
              {error && <p className="text-xs text-[#E07A5F]">{error}</p>}
            </div>

            {/* Supported Sources + Privacy Line */}
            <div className="pt-6 border-t border-white/10 space-y-2.5 text-xs text-white/45">
              <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono-tabular text-white/55">
                <span>Claude Code</span>
                <span>Codex CLI</span>
                <span>Antigravity</span>
                <span>Gemini CLI</span>
                <span>OpenCode</span>
                <span>ChatGPT Export</span>
              </div>
              <div>{t.landingPrivacy}</div>
            </div>
          </div>

          {/* Right: Live 9:16 Sample Card Preview */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <Link
              href="/demo/typical"
              className={`block w-full max-w-[350px] aspect-[9/16] rounded-2xl border p-6 flex flex-col justify-between transition-colors ${
                dragActive ? "border-white bg-white/[0.04]" : "border-white/15 bg-[#0D0D10] hover:border-white/30"
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-white/80">@{sample.profile.handle}</span>
                <span className="font-mono-tabular text-white/45">{sample.year}</span>
              </div>

              <div className="space-y-1.5 pt-2">
                <div className="flex items-end justify-between">
                  <div className="text-5xl font-semibold tracking-tight tabular-nums leading-none">
                    {formatCompactNumber(sample.tokens.total)}
                  </div>
                  <div className="font-mono-tabular text-base text-white/80">
                    {formatUsd(sample.tokens.estimatedApiCostUsd)}
                  </div>
                </div>
                <div className="text-xs text-white/45">{t.tokensWithAi}</div>
              </div>

              <div className="my-auto py-3">
                <TimelineCanvas
                  timeline={timeline}
                  locale={locale}
                  theme={DARK_CHART_THEME}
                  compactLabels
                  width={520}
                  height={230}
                  className="w-full h-44"
                />
              </div>

              <div className="space-y-3 pt-4 border-t border-white/10">
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/65">
                  {timeline.legend.map((item) => (
                    <span key={item.name} className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-xs inline-block" style={{ backgroundColor: item.color }} />
                      <span>{item.name}</span>
                    </span>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t border-white/10">
                  <div>
                    <div className="text-white/45">{t.activeDays}</div>
                    <div className="font-mono-tabular font-medium mt-0.5">{sample.activity.activeDays}d</div>
                  </div>
                  <div>
                    <div className="text-white/45">{t.topModel}</div>
                    <div className="font-medium mt-0.5 truncate">Opus 4.6</div>
                  </div>
                  <div className="text-right">
                    <div className="text-white/45">{t.peakHour}</div>
                    <div className="font-mono-tabular font-medium mt-0.5">02:00</div>
                  </div>
                </div>
              </div>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
