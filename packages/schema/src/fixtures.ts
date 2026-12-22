import type { RecapData } from "./schema.js";

function makeDeterministicDays(
  year: number,
  startDay: number,
  endDay: number,
  activeFilter: (d: number) => boolean,
  tokenFn: (d: number) => number,
  agentFn: (d: number, tokens: number) => Record<string, number>,
) {
  const result: RecapData["activity"]["byDay"] = [];
  const base = Date.UTC(year, 0, 1);
  for (let d = startDay; d <= endDay; d++) {
    if (!activeFilter(d)) continue;
    const dt = new Date(base + d * 86_400_000);
    const iso = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
    const tokens = Math.round(tokenFn(d));
    result.push({
      date: iso,
      tokens,
      sessions: Math.max(1, Math.round(tokens / 260_000)),
      byAgent: agentFn(d, tokens),
    });
  }
  return result;
}

export const DEMO_PROFILES: Record<"sparse" | "typical" | "heavy", RecapData> = {
  sparse: {
    schemaVersion: "1.0",
    year: 2026,
    locale: "ko",
    generatedAt: "2026-12-22T12:00:00Z",
    profile: { handle: "jiwon", displayName: "Jiwon" },
    visibility: { showCost: true, showFocusAreas: true, showHours: true },
    sources: ["Claude Code"],
    tokens: {
      input: 820_000,
      output: 390_000,
      cacheRead: 3_120_000,
      cacheWrite: 470_000,
      total: 4_800_000,
      estimatedApiCostUsd: 24,
      cacheSavingsUsd: 14,
    },
    activity: {
      firstActiveDate: "2026-11-24",
      lastActiveDate: "2026-12-21",
      activeDays: 14,
      totalSessions: 38,
      totalPrompts: 312,
      longestStreakDays: 5,
      peakDay: { date: "2026-12-14", tokens: 920_000, sessions: 5 },
      byMonth: [
        { month: 11, tokens: 1_400_000, sessions: 11, byAgent: { "Claude Code": 1_400_000 } },
        { month: 12, tokens: 3_400_000, sessions: 27, byAgent: { "Claude Code": 3_400_000 } },
      ],
      byDay: makeDeterministicDays(
        2026,
        327,
        354,
        (d) => [0, 1, 3, 5, 6, 9, 12, 13, 15, 18, 20, 21, 24, 26].includes(d - 327),
        (d) => (d === 347 ? 920_000 : 180_000 + ((d * 79_193) % 420_000)),
        (_, tokens) => ({ "Claude Code": tokens }),
      ),
      byHour: [
        0, 0, 0, 0, 0, 0,
        0, 0, 0, 0, 0, 0,
        0, 0, 120_000, 240_000, 190_000, 0,
        0, 310_000, 740_000, 1_120_000, 880_000, 380_000,
      ],
    },
    breakdown: {
      agents: [{ name: "Claude Code", tokens: 4_800_000, sessions: 38, share: 100 }],
      models: [{ name: "Claude Sonnet 5.6", provider: "Anthropic", tokens: 4_800_000, costUsd: 24, share: 100 }],
      focusAreas: [{ label: "개인 포트폴리오 웹", labelEn: "Personal portfolio site", share: 100, sessions: 38 }],
    },
    narrative: {
      observation: "11월 말에 첫 세션을 시작해 주로 퇴근 후 저녁 시간에 짧고 빠르게 작업했습니다.",
      observationEn: "Started in late November, working mainly in focused evening sprints after work.",
    },
  },

  typical: {
    schemaVersion: "1.0",
    year: 2026,
    locale: "ko",
    generatedAt: "2026-12-22T12:00:00Z",
    profile: { handle: "mino", displayName: "Mino" },
    visibility: { showCost: true, showFocusAreas: true, showHours: true },
    sources: ["Claude Code", "Codex CLI", "Antigravity"],
    tokens: {
      input: 42_100_000,
      output: 18_420_000,
      cacheRead: 298_400_000,
      cacheWrite: 21_500_000,
      total: 380_420_000,
      estimatedApiCostUsd: 1842.5,
      cacheSavingsUsd: 1210.4,
    },
    activity: {
      firstActiveDate: "2026-01-03",
      lastActiveDate: "2026-12-22",
      activeDays: 248,
      totalSessions: 1420,
      totalPrompts: 18430,
      longestStreakDays: 47,
      peakDay: { date: "2026-10-14", tokens: 12_400_000, sessions: 19 },
      byMonth: [
        { month: 1, tokens: 22_000_000, sessions: 88, byAgent: { "Claude Code": 22_000_000 } },
        { month: 2, tokens: 24_500_000, sessions: 94, byAgent: { "Claude Code": 24_500_000 } },
        { month: 3, tokens: 26_200_000, sessions: 102, byAgent: { "Claude Code": 26_200_000 } },
        { month: 4, tokens: 29_100_000, sessions: 110, byAgent: { "Claude Code": 22_100_000, "Codex CLI": 7_000_000 } },
        { month: 5, tokens: 30_400_000, sessions: 118, byAgent: { "Claude Code": 21_000_000, "Codex CLI": 9_400_000 } },
        { month: 6, tokens: 27_800_000, sessions: 108, byAgent: { "Claude Code": 18_000_000, "Codex CLI": 9_800_000 } },
        { month: 7, tokens: 31_500_000, sessions: 121, byAgent: { "Claude Code": 17_200_000, "Codex CLI": 9_300_000, Antigravity: 5_000_000 } },
        { month: 8, tokens: 32_900_000, sessions: 126, byAgent: { "Claude Code": 16_000_000, "Codex CLI": 10_400_000, Antigravity: 6_500_000 } },
        { month: 9, tokens: 35_100_000, sessions: 132, byAgent: { "Claude Code": 15_100_000, "Codex CLI": 11_500_000, Antigravity: 8_500_000 } },
        { month: 10, tokens: 49_200_000, sessions: 168, byAgent: { "Claude Code": 16_200_000, "Codex CLI": 16_800_000, Antigravity: 16_200_000 } },
        { month: 11, tokens: 37_400_000, sessions: 134, byAgent: { "Claude Code": 12_400_000, "Codex CLI": 12_800_000, Antigravity: 12_200_000 } },
        { month: 12, tokens: 34_320_000, sessions: 119, byAgent: { "Claude Code": 12_300_000, "Codex CLI": 11_900_000, Antigravity: 10_120_000 } },
      ],
      byDay: makeDeterministicDays(
        2026,
        2,
        355,
        (d) => (d * 37) % 10 < 7,
        (d) => (d === 286 ? 12_400_000 : 850_000 + ((d * 217_319) % 2_100_000)),
        (d, tokens): Record<string, number> => {
          if (d < 90) return { "Claude Code": tokens };
          if (d < 180) return { "Claude Code": Math.round(tokens * 0.68), "Codex CLI": Math.round(tokens * 0.32) };
          return {
            "Claude Code": Math.round(tokens * 0.4),
            "Codex CLI": Math.round(tokens * 0.33),
            Antigravity: Math.round(tokens * 0.27),
          };
        },
      ),
      byHour: [
        24_000_000, 32_000_000, 38_000_000, 28_000_000, 14_000_000, 8_000_000,
        4_000_000, 5_000_000, 7_000_000, 10_000_000, 12_000_000, 14_000_000,
        13_000_000, 16_000_000, 21_000_000, 24_000_000, 22_000_000, 18_000_000,
        12_000_000, 11_000_000, 13_000_000, 15_000_000, 18_000_000, 21_420_000,
      ],
    },
    breakdown: {
      agents: [
        { name: "Claude Code", tokens: 213_000_000, sessions: 780, share: 56 },
        { name: "Codex CLI", tokens: 98_900_000, sessions: 390, share: 26 },
        { name: "Antigravity", tokens: 68_520_000, sessions: 250, share: 18 },
      ],
      models: [
        { name: "Claude Opus 5.6", provider: "Anthropic", tokens: 182_600_000, costUsd: 980, share: 48 },
        { name: "GPT-6.2 Sol", provider: "OpenAI", tokens: 98_900_000, costUsd: 420, share: 26 },
        { name: "Gemini 4 Neon", provider: "Google", tokens: 68_520_000, costUsd: 290, share: 18 },
        { name: "Claude Sonnet 5.6", provider: "Anthropic", tokens: 30_400_000, costUsd: 152.5, share: 8 },
      ],
      focusAreas: [
        { label: "클라우드 인프라 & 쿠버네티스", labelEn: "Cloud infrastructure & Kubernetes", share: 42 },
        { label: "웹 프로덕트 & UI", labelEn: "Web products & UI", share: 35 },
        { label: "개발자 CLI & 자동화", labelEn: "Developer CLI & automation", share: 23 },
      ],
      git: { commits: 1142, repos: 14 },
    },
    narrative: {
      observation: "상반기엔 Claude 중심이었지만 하반기부터 Codex와 Antigravity를 작업 성격에 따라 병행했습니다. 자정 이후에 가장 긴 세션이 몰렸습니다.",
      observationEn: "Relied mostly on Claude early in the year, then split workflows across Codex and Antigravity in the second half. Longest sessions clustered past midnight.",
    },
  },

  heavy: {
    schemaVersion: "1.0",
    year: 2026,
    locale: "ko",
    generatedAt: "2026-12-22T12:00:00Z",
    profile: { handle: "alex_eng", displayName: "Alex" },
    visibility: { showCost: true, showFocusAreas: true, showHours: true },
    sources: ["Claude Code", "Codex CLI", "Antigravity", "Gemini CLI", "OpenCode", "Cursor", "Cline", "Copilot CLI"],
    tokens: {
      input: 194_000_000,
      output: 96_000_000,
      cacheRead: 1_990_000_000,
      cacheWrite: 130_000_000,
      total: 2_410_000_000,
      estimatedApiCostUsd: 11640,
      cacheSavingsUsd: 8490,
    },
    activity: {
      firstActiveDate: "2026-01-01",
      lastActiveDate: "2026-12-22",
      activeDays: 358,
      totalSessions: 6840,
      totalPrompts: 84910,
      longestStreakDays: 112,
      peakDay: { date: "2026-09-28", tokens: 48_200_000, sessions: 54 },
      byMonth: Array.from({ length: 12 }, (_, idx) => {
        const m = idx + 1;
        const c = 98_000_000 + ((m * 13) % 24) * 1_000_000;
        const x = 44_000_000 + m * 2_200_000;
        const a = 24_000_000 + m * 2_600_000;
        const g = 10_000_000;
        const o = 10_000_000;
        return {
          month: m,
          tokens: c + x + a + g + o,
          sessions: 520 + m * 12,
          byAgent: {
            "Claude Code": c,
            "Codex CLI": x,
            Antigravity: a,
            "Gemini CLI": g,
            OpenCode: o,
          },
        };
      }),
      byDay: makeDeterministicDays(
        2026,
        0,
        355,
        (d) => d % 50 !== 0,
        (d) => (d === 270 ? 48_200_000 : 4_200_000 + ((d * 611_113) % 5_600_000)),
        (_, tokens) => ({
          "Claude Code": Math.round(tokens * 0.49),
          "Codex CLI": Math.round(tokens * 0.24),
          Antigravity: Math.round(tokens * 0.17),
          "Gemini CLI": Math.round(tokens * 0.05),
          OpenCode: Math.round(tokens * 0.05),
        }),
      ),
      byHour: [
        65_000_000, 58_000_000, 48_000_000, 35_000_000, 28_000_000, 30_000_000,
        42_000_000, 58_000_000, 86_000_000, 118_000_000, 140_000_000, 152_000_000,
        148_000_000, 174_000_000, 198_000_000, 186_000_000, 165_000_000, 144_000_000,
        110_000_000, 96_000_000, 102_000_000, 115_000_000, 128_000_000, 120_000_000,
      ],
    },
    breakdown: {
      agents: [
        { name: "Claude Code", tokens: 1_180_000_000, sessions: 3120, share: 49 },
        { name: "Codex CLI", tokens: 578_000_000, sessions: 1640, share: 24 },
        { name: "Antigravity", tokens: 410_000_000, sessions: 1120, share: 17 },
        { name: "Gemini CLI", tokens: 82_000_000, sessions: 320, share: 3.4 },
        { name: "OpenCode", tokens: 64_000_000, sessions: 260, share: 2.7 },
        { name: "Cursor", tokens: 48_000_000, sessions: 190, share: 2.0 },
        { name: "Cline", tokens: 28_000_000, sessions: 110, share: 1.1 },
        { name: "Copilot CLI", tokens: 20_000_000, sessions: 80, share: 0.8 },
      ],
      models: [
        { name: "Claude Opus 5.6", provider: "Anthropic", tokens: 988_000_000, costUsd: 5400, share: 41 },
        { name: "GPT-6.3 Astra", provider: "OpenAI", tokens: 578_000_000, costUsd: 2600, share: 24 },
        { name: "Gemini 4 Carbon", provider: "Google", tokens: 458_000_000, costUsd: 1900, share: 19 },
        { name: "Claude Sonnet 5.6", provider: "Anthropic", tokens: 192_000_000, costUsd: 820, share: 8 },
        { name: "Gemini 3.8 Flash", provider: "Google", tokens: 96_000_000, costUsd: 420, share: 4 },
        { name: "GPT-6 Luna", provider: "OpenAI", tokens: 52_000_000, costUsd: 260, share: 2.2 },
        { name: "DeepSeek V4-Pro", provider: "DeepSeek", tokens: 46_000_000, costUsd: 240, share: 1.8 },
      ],
      focusAreas: [
        { label: "분산 백엔드 & 파이프라인", labelEn: "Distributed backend & pipelines", share: 39 },
        { label: "멀티 에이전트 오케스트레이션", labelEn: "Multi-agent orchestration", share: 28 },
        { label: "디자인 시스템", labelEn: "Design systems", share: 19 },
        { label: "외 4개 영역", labelEn: "4 other areas", share: 14 },
      ],
      git: { commits: 4280, repos: 37 },
    },
    narrative: {
      observation: "연중 358일 동안 다수의 에이전트를 병렬 운용했습니다. 91% 이상의 높은 캐시 효율을 유지하며 일과 시간 중심으로 대규모 작업을 처리했습니다.",
      observationEn: "Ran multiple agents in parallel across 358 days while maintaining 91%+ prompt cache efficiency, peaking during core afternoon work hours.",
    },
  },
};
