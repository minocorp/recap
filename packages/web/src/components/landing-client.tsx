"use client";

import Link from "next/link";
import { useState } from "react";
import { RecapSchema, type Locale, type RecapData } from "@minocorp/recap-schema";
import { RecapExperience } from "./recap-experience";

export function LandingClient({ origin }: { origin: string }) {
  const [locale, setLocale] = useState<Locale>("ko");
  const [copied, setCopied] = useState(false);
  const [localRecap, setLocalRecap] = useState<RecapData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isKo = locale === "ko";
  const skillUrl = `${origin}/SKILL.md`;
  const promptText = isKo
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
      const parsed = RecapSchema.safeParse(JSON.parse(await file.text()));
      if (!parsed.success) {
        setError(isKo ? "유효한 Recap 1.0 JSON이 아닙니다." : "Invalid Recap 1.0 JSON file.");
        return;
      }
      setLocalRecap(parsed.data);
    } catch {
      setError(isKo ? "JSON 파일을 읽을 수 없습니다." : "Failed to parse JSON file.");
    }
  };

  if (localRecap) {
    return <RecapExperience recap={localRecap} onResetLocal={() => setLocalRecap(null)} />;
  }

  return (
    <div
      className="min-h-screen bg-[#09090B] text-white flex flex-col"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        void loadJsonFile(e.dataTransfer.files?.[0]);
      }}
    >
      {/* Minimal Header */}
      <header className="w-full max-w-2xl mx-auto px-5 h-14 flex items-center justify-between text-xs shrink-0">
        <span className="text-sm font-semibold tracking-tight">Recap</span>
        <div className="flex items-center gap-4">
          <Link href="/demo/typical" className="text-white/50 hover:text-white">
            {isKo ? "예시 보기" : "Demo"}
          </Link>
          <button
            type="button"
            onClick={() => setLocale((l) => (l === "ko" ? "en" : "ko"))}
            className="text-white/55 hover:text-white bg-transparent border-0 cursor-pointer p-0 font-mono-tabular"
          >
            {locale.toUpperCase()}
          </button>
        </div>
      </header>

      {/* Single Focused Center Entry */}
      <main className="flex-1 flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-lg space-y-8">
          <div className="space-y-3">
            <div className="font-mono-tabular text-xs text-white/40">2026</div>
            <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.1]">
              {isKo ? (
                <>
                  AI와 보낸 한 해를
                  <br />한 번에 정리하세요.
                </>
              ) : (
                <>
                  Your year with AI,
                  <br />
                  in five cards.
                </>
              )}
            </h1>
            <p className="text-sm text-white/55 leading-relaxed">
              {isKo
                ? "사용 중인 AI 에이전트에 아래 한 줄을 붙여넣으면 로컬 토큰 로그를 집계해 연말결산 링크를 만들어줍니다."
                : "Paste this line into your AI agent to summarize local token logs into a shareable year-in-review."}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border border-white/15 bg-white/[0.03]">
            <code className="font-mono-tabular text-xs text-white/90 break-all">{promptText}</code>
            <button
              type="button"
              onClick={handleCopy}
              className="px-4 py-2 rounded bg-white text-black font-medium text-xs shrink-0 border-0 cursor-pointer hover:bg-white/90"
            >
              {copied ? (isKo ? "복사됨" : "Copied") : isKo ? "복사" : "Copy"}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1 text-xs">
            <div className="flex items-center gap-3">
              <Link
                href="/demo/typical"
                className="px-4 py-2.5 rounded bg-white/10 hover:bg-white/15 text-white font-medium"
              >
                {isKo ? "결과물 예시 보기 →" : "View sample →"}
              </Link>
              <label className="text-white/50 hover:text-white cursor-pointer underline underline-offset-4">
                {isKo ? "JSON 열기" : "Open JSON"}
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => void loadJsonFile(e.target.files?.[0])}
                  className="hidden"
                />
              </label>
            </div>
            <span className="text-white/40">
              {isKo ? "원문 코드는 업로드되지 않습니다" : "Raw code stays local"}
            </span>
          </div>

          {error && <p className="text-xs text-[#E07A5F]">{error}</p>}
        </div>
      </main>
    </div>
  );
}
