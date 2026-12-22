"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  DEMO_PROFILES,
  RecapSchema,
  buildRecapViewModel,
  type Locale,
  type RecapData,
} from "@minocorp/recap-schema";
import { DARK_CHART_THEME, TimelineCanvas } from "./charts";
import { RecapExperience } from "./recap-experience";

type EntryTab = "agent" | "cli" | "json";
type DemoKey = keyof typeof DEMO_PROFILES;

export function LandingClient({
  origin,
  initialLocale = "ko",
  year = 2026,
}: {
  origin: string;
  initialLocale?: Locale;
  year?: number;
}) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [tab, setTab] = useState<EntryTab>("agent");
  const [demoKey, setDemoKey] = useState<DemoKey>("typical");
  const [copied, setCopied] = useState(false);
  const [showPaths, setShowPaths] = useState(false);
  const [localRecap, setLocalRecap] = useState<RecapData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isKo = locale === "ko";
  const skillUrl = `${origin}/SKILL.md`;
  const agentPrompt = isKo
    ? `${skillUrl} 읽고 내 ${year} Recap 만들어줘`
    : `Read ${skillUrl} and build my ${year} Recap`;
  const cliCommand = `curl -fsSL ${origin}/cli.mjs -o /tmp/recap.mjs && node /tmp/recap.mjs collect --year ${year} --out /tmp/recap`;

  const activeCopyText = tab === "cli" ? cliCommand : agentPrompt;
  const demoRecap = DEMO_PROFILES[demoKey];
  const demoVm = useMemo(() => buildRecapViewModel(demoRecap, locale), [demoRecap, locale]);

  const handleCopy = () => {
    navigator.clipboard?.writeText(activeCopyText).catch(() => {});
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
      className="min-h-[100dvh] bg-[#09090B] text-white flex flex-col"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        void loadJsonFile(e.dataTransfer.files?.[0]);
      }}
    >
      {/* Minimal Header */}
      <header className="w-full max-w-5xl mx-auto px-5 h-14 flex items-center justify-between text-xs shrink-0">
        <span className="text-sm font-semibold tracking-tight">Recap</span>
        <div className="flex items-center gap-4">
          <Link href="/demo/typical" className="text-white/55 hover:text-white">
            {isKo ? "예시 보기" : "Demo"}
          </Link>
          <a
            href="https://github.com/minocorp/recap"
            target="_blank"
            rel="noreferrer"
            className="text-white/55 hover:text-white"
          >
            GitHub
          </a>
          <button
            type="button"
            onClick={() => setLocale((l) => (l === "ko" ? "en" : "ko"))}
            className="px-2 py-0.5 rounded border border-white/15 text-white/70 hover:text-white bg-transparent cursor-pointer font-mono-tabular"
          >
            {locale.toUpperCase()}
          </button>
        </div>
      </header>

      {/* 2-Column Editorial Entry + Live Visual Preview */}
      <main className="flex-1 flex items-center justify-center px-5 py-8 md:py-12">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-10 lg:gap-14 items-center">
          {/* Left: Headline & 3-Tab Entry */}
          <div className="space-y-6">
            <div className="space-y-3">
              <div className="font-mono-tabular text-xs text-white/40">{year}</div>
              <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.1]">
                {isKo ? (
                  <>
                    AI와 보낸 한 해를
                    <br />다섯 장의 카드로.
                  </>
                ) : (
                  <>
                    Your year with AI,
                    <br />
                    in five cards.
                  </>
                )}
              </h1>
              <p className="text-sm text-white/55 leading-relaxed max-w-md">
                {isKo
                  ? "로컬 AI 에이전트 로그를 집계해 공유 링크와 인스타 스토리·X 카드를 만듭니다. 원문 대화와 코드는 기기 밖으로 나가지 않습니다."
                  : "Summarize local AI coding logs into a shareable story and Instagram / X cards. Raw transcripts and code never leave your machine."}
              </p>
            </div>

            {/* Entry Tabs */}
            <div className="space-y-3 max-w-lg">
              <div className="flex items-center gap-1.5 text-xs">
                {(
                  [
                    ["agent", isKo ? "AI 에이전트" : "AI Agent"],
                    ["cli", isKo ? "터미널 직접 실행" : "Terminal"],
                    ["json", isKo ? "JSON 열기" : "Open JSON"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setTab(id);
                      setCopied(false);
                    }}
                    className={`px-3 py-1.5 rounded-md border cursor-pointer ${
                      tab === id
                        ? "border-white/30 bg-white/10 text-white font-medium"
                        : "border-transparent bg-transparent text-white/50 hover:text-white/80"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {tab !== "json" ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-white/15 bg-white/[0.03]">
                  <code className="font-mono-tabular text-xs text-white/90 break-all leading-relaxed">
                    {activeCopyText}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="px-4 py-2 rounded-md bg-white text-black font-medium text-xs shrink-0 border-0 cursor-pointer hover:bg-white/90"
                  >
                    {copied ? (isKo ? "복사됨" : "Copied") : isKo ? "복사" : "Copy"}
                  </button>
                </div>
              ) : (
                <label className="block w-full py-7 px-5 rounded-xl border border-dashed border-white/25 hover:border-white/50 bg-white/[0.02] cursor-pointer text-center text-xs text-white/75">
                  {isKo
                    ? "recap.json 파일을 선택하거나 여기로 드래그하세요 (서버 전송 없음)"
                    : "Choose or drop recap.json here (stays offline in browser)"}
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={(e) => void loadJsonFile(e.target.files?.[0])}
                    className="hidden"
                  />
                </label>
              )}

              {error && <p className="text-xs text-[#E07A5F]">{error}</p>}
            </div>

            {/* Trust & Transparency Footer */}
            <div className="space-y-2 pt-1 text-xs text-white/45 max-w-lg">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                <span>
                  {isKo
                    ? "Claude Code · Codex · Cursor · Antigravity · Gemini CLI · OpenCode"
                    : "Claude Code · Codex · Cursor · Antigravity · Gemini CLI · OpenCode"}
                </span>
                <button
                  type="button"
                  onClick={() => setShowPaths((v) => !v)}
                  className="text-white/55 hover:text-white underline underline-offset-4 bg-transparent border-0 cursor-pointer p-0 text-xs"
                >
                  {isKo ? "읽는 경로 보기" : "What it reads"}
                </button>
              </div>
              {showPaths && (
                <div className="rounded-lg border border-white/10 bg-white/[0.02] p-3 text-[11px] font-mono-tabular text-white/55 leading-relaxed">
                  ~/.claude/projects · ~/.codex/sessions · ~/.cursor/projects · ~/.gemini/antigravity · ~/.gemini/tmp · ~/.local/share/opencode
                  <div className="font-sans text-white/45 mt-1">
                    {isKo
                      ? "수집 후 API 키·이메일·로컬 경로는 자동 마스킹되며, 숫자 통계 JSON만 선택적으로 게시합니다."
                      : "Secrets, emails, and local paths are redacted locally. Only aggregate summary JSON is published if you approve."}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right: Live Preview Card */}
          <div className="flex flex-col items-center lg:items-end space-y-3">
            <Link
              href={`/demo/${demoKey}`}
              className="group block w-full max-w-[300px] aspect-[9/16] rounded-2xl border border-white/15 hover:border-white/30 bg-[#0D0D10] p-5 flex flex-col justify-between transition-colors"
            >
              <div className="space-y-2.5">
                <div className="flex gap-1">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className="flex-1 h-[2px]"
                      style={{ backgroundColor: i === 0 ? "#FFFFFF" : "rgba(255,255,255,0.16)" }}
                    />
                  ))}
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-white/80">@{demoVm.handle}</span>
                  <span className="font-mono-tabular text-white/45">RECAP {demoVm.year}</span>
                </div>
              </div>

              <div className="space-y-1.5 my-auto">
                <div className="font-semibold tracking-tight tabular-nums leading-none text-[50px]">
                  {demoVm.totalTokensCompact}
                </div>
                <div className="text-xs text-white/55">
                  {isKo ? `${demoVm.year}년 AI와 오간 토큰` : `Tokens with AI in ${demoVm.year}`}
                </div>
                <div className="pt-4">
                  <TimelineCanvas
                    timeline={demoVm.timeline}
                    locale={locale}
                    theme={DARK_CHART_THEME}
                    compactLabels
                    width={440}
                    height={190}
                    className="w-full h-32"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/10 text-[11px]">
                  <div>
                    <div className="text-white/45">{isKo ? "활동일" : "Active"}</div>
                    <div className="font-mono-tabular font-medium mt-0.5">{demoRecap.activity.activeDays}d</div>
                  </div>
                  <div>
                    <div className="text-white/45">{isKo ? "API 환산" : "Value"}</div>
                    <div className="font-mono-tabular font-medium mt-0.5">{demoVm.apiValueFormatted}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-white/45">{isKo ? "피크" : "Peak"}</div>
                    <div className="font-mono-tabular font-medium mt-0.5">
                      {demoVm.hourSummary?.peakLabel ?? `${demoRecap.activity.longestStreakDays}d`}
                    </div>
                  </div>
                </div>
                <div className="text-center text-[11px] text-white/55 group-hover:text-white pt-1">
                  {isKo ? "클릭해서 예시 스토리 열어보기 →" : "Click to explore interactive demo →"}
                </div>
              </div>
            </Link>

            <div className="w-full max-w-[300px] flex items-center justify-center gap-1.5 text-[11px]">
              {(
                [
                  ["sparse", isKo ? "라이트" : "Light"],
                  ["typical", isKo ? "일반" : "Typical"],
                  ["heavy", isKo ? "헤비" : "Heavy"],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setDemoKey(k)}
                  className={`px-2.5 py-1 rounded-md border cursor-pointer ${
                    demoKey === k
                      ? "border-white/30 bg-white/10 text-white"
                      : "border-transparent bg-transparent text-white/45 hover:text-white/80"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
