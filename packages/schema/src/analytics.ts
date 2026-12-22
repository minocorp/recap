import type { AgentBreakdownItem, ModelBreakdownItem, RecapData, RecapVisibility } from "./schema.js";

export type Locale = "ko" | "en";

const KNOWN_AGENT_COLORS: Array<[RegExp, string]> = [
  [/claude/i, "#E07A5F"],
  [/codex|openai/i, "#2EC4B6"],
  [/antigravity/i, "#4D8BFF"],
  [/gemini/i, "#60A5FA"],
  [/cursor/i, "#9B8AFB"],
  [/opencode/i, "#F59E0B"],
  [/cline|roo/i, "#EC4899"],
  [/copilot/i, "#38BDF8"],
  [/chatgpt/i, "#10A37F"],
  [/other|외/i, "#7E8796"],
];

const FALLBACK_PALETTE = [
  "#E07A5F",
  "#2EC4B6",
  "#4D8BFF",
  "#9B8AFB",
  "#F59E0B",
  "#7E8796",
];

export function getAgentColor(name: string, index = 0): string {
  for (const [pattern, color] of KNOWN_AGENT_COLORS) {
    if (pattern.test(name)) return color;
  }
  return FALLBACK_PALETTE[index % FALLBACK_PALETTE.length] ?? "#7E8796";
}

export function formatCompactNumber(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "0";
  if (value >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(value >= 10_000_000_000 ? 1 : 2)}B`;
  }
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1)}M`;
  }
  if (value >= 1_000) {
    return `${Math.round(value / 1_000)}K`;
  }
  return Math.round(value).toLocaleString("en-US");
}

export function formatUsd(value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value)) return "$0";
  if (value >= 100) {
    return `$${Math.round(value).toLocaleString("en-US")}`;
  }
  if (value >= 1) {
    return `$${value.toFixed(0)}`;
  }
  return `$${value.toFixed(2)}`;
}

export function formatShortDate(isoDate: string | undefined, locale: Locale): string {
  if (!isoDate) return "";
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (locale === "ko") return `${month}월 ${day}일`;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${months[month - 1] ?? ""} ${day}`;
}

export function formatDateSpan(recap: RecapData, locale: Locale): string {
  const first = recap.activity.firstActiveDate;
  const last = recap.activity.lastActiveDate;
  if (first && last) {
    return `${formatShortDate(first, locale)} — ${formatShortDate(last, locale)}`;
  }
  return String(recap.year);
}

export function computeCacheHitPct(tokens: RecapData["tokens"]): number | null {
  const denom = tokens.input + tokens.cacheRead + tokens.cacheWrite;
  if (denom <= 0 || tokens.cacheRead <= 0) return null;
  return Math.round((tokens.cacheRead / denom) * 1000) / 10;
}

export function computeScaleMetaphor(totalTokens: number, locale: Locale): string {
  if (totalTokens <= 0) {
    return locale === "ko"
      ? "아직 집계된 토큰 기록이 없습니다"
      : "No token activity recorded yet";
  }
  if (totalTokens < 135_000) {
    return locale === "ko"
      ? "짧은 단편소설 한 편 분량의 텍스트를 주고받았습니다"
      : "Roughly a short story worth of text exchanged";
  }
  // Average 100,000-word novel ≈ 135,000 tokens
  const novels = totalTokens / 135_000;
  const rounded =
    novels >= 10
      ? Math.round(novels).toLocaleString("en-US")
      : (Math.round(novels * 10) / 10).toFixed(1).replace(/\.0$/, "");
  return locale === "ko"
    ? `장편소설 약 ${rounded}권 분량의 텍스트를 주고받았습니다`
    : `Roughly ${rounded} novels worth of text exchanged`;
}

export interface RolledUpItem {
  name: string;
  tokens: number;
  share: number;
  isOther?: boolean;
  otherCount?: number;
}

export function rollupAgents(agents: AgentBreakdownItem[], maxVisible = 3, locale: Locale = "ko"): RolledUpItem[] {
  const sorted = [...agents].sort((a, b) => b.tokens - a.tokens);
  if (sorted.length <= maxVisible + 1) {
    return sorted.map((a) => ({ name: a.name, tokens: a.tokens, share: Math.round(a.share) }));
  }
  const top: RolledUpItem[] = sorted.slice(0, maxVisible).map((a) => ({ name: a.name, tokens: a.tokens, share: Math.round(a.share) }));
  const rest = sorted.slice(maxVisible);
  const restTokens = rest.reduce((acc, item) => acc + item.tokens, 0);
  const restShare = Math.max(1, 100 - top.reduce((acc, item) => acc + item.share, 0));
  top.push({
    name: locale === "ko" ? `외 ${rest.length}개 에이전트` : `Other ${rest.length} agents`,
    tokens: restTokens,
    share: restShare,
    isOther: true,
    otherCount: rest.length,
  });
  return top;
}

export function rollupModels(models: ModelBreakdownItem[], maxVisible = 3, locale: Locale = "ko"): RolledUpItem[] {
  const sorted = [...models].sort((a, b) => b.tokens - a.tokens);
  if (sorted.length <= maxVisible + 1) {
    return sorted.map((m) => ({ name: m.name, tokens: m.tokens, share: Math.round(m.share) }));
  }
  const top: RolledUpItem[] = sorted.slice(0, maxVisible).map((m) => ({ name: m.name, tokens: m.tokens, share: Math.round(m.share) }));
  const rest = sorted.slice(maxVisible);
  const restTokens = rest.reduce((acc, item) => acc + item.tokens, 0);
  const restShare = Math.max(1, 100 - top.reduce((acc, item) => acc + item.share, 0));
  top.push({
    name: locale === "ko" ? `외 ${rest.length}개 모델` : `Other ${rest.length} models`,
    tokens: restTokens,
    share: restShare,
    isOther: true,
    otherCount: rest.length,
  });
  return top;
}

export interface TimelineBucket {
  key: string;
  labelKo: string;
  labelEn: string;
  total: number;
  stacks: Array<{ name: string; value: number; color: string }>;
}

export interface TimelineView {
  mode: "daily" | "monthly";
  spanDays: number;
  buckets: TimelineBucket[];
  legend: Array<{ name: string; color: string; share: number; tokens: number }>;
}

const MONTH_KO = ["1월", "2월", "3월", "4월", "5월", "6월", "7월", "8월", "9월", "10월", "11월", "12월"];
const MONTH_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parseIsoDateUtc(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1));
}

function formatUtcIso(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function buildTimelineView(recap: RecapData, locale: Locale = "ko"): TimelineView {
  const rolledAgents = rollupAgents(recap.breakdown.agents, 3, locale);
  const topAgentNames = new Set(rolledAgents.filter((a) => !a.isOther).map((a) => a.name));
  const otherLabel = rolledAgents.find((a) => a.isOther)?.name ?? (locale === "ko" ? "기타" : "Other");

  const legend = rolledAgents.map((a, idx) => ({
    name: a.name,
    color: a.isOther ? "#7E8796" : getAgentColor(a.name, idx),
    share: a.share,
    tokens: a.tokens,
  }));

  const mapByAgentToStacks = (byAgent: Record<string, number>, fallbackTotal: number) => {
    const entries = Object.entries(byAgent).filter(([, v]) => v > 0);
    if (entries.length === 0) {
      if (fallbackTotal <= 0) return [];
      const primaryName = rolledAgents[0]?.name ?? "AI";
      return [{ name: primaryName, value: fallbackTotal, color: getAgentColor(primaryName, 0) }];
    }
    const grouped = new Map<string, number>();
    for (const [name, val] of entries) {
      const target = topAgentNames.size === 0 || topAgentNames.has(name) ? name : otherLabel;
      grouped.set(target, (grouped.get(target) ?? 0) + val);
    }
    const orderedNames = legend.map((l) => l.name);
    return [...grouped.entries()]
      .sort((a, b) => {
        const ia = orderedNames.indexOf(a[0]);
        const ib = orderedNames.indexOf(b[0]);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      })
      .map(([name, value], idx) => ({
        name,
        value,
        color: name === otherLabel && rolledAgents.some((r) => r.isOther) ? "#7E8796" : getAgentColor(name, idx),
      }));
  };

  // Auto-zoom to daily bars when active span is <= 45 days and daily records exist
  const days = recap.activity.byDay;
  if (days.length > 0 && recap.activity.firstActiveDate && recap.activity.lastActiveDate) {
    const start = parseIsoDateUtc(recap.activity.firstActiveDate);
    const end = parseIsoDateUtc(recap.activity.lastActiveDate);
    const diffDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1);

    if (diffDays <= 45) {
      const spanDays = Math.max(14, Math.min(35, diffDays));
      const windowStart = new Date(end.getTime() - (spanDays - 1) * 86_400_000);
      const dayMap = new Map(days.map((d) => [d.date, d]));
      const buckets: TimelineBucket[] = [];

      for (let i = 0; i < spanDays; i++) {
        const cur = new Date(windowStart.getTime() + i * 86_400_000);
        const iso = formatUtcIso(cur);
        const rec = dayMap.get(iso);
        const lbl = `${cur.getUTCMonth() + 1}/${cur.getUTCDate()}`;
        const total = rec?.tokens ?? 0;
        buckets.push({
          key: iso,
          labelKo: lbl,
          labelEn: lbl,
          total,
          stacks: rec ? mapByAgentToStacks(rec.byAgent, total) : [],
        });
      }

      return { mode: "daily", spanDays, buckets, legend };
    }
  }

  // Standard 12-month view
  const monthMap = new Map(recap.activity.byMonth.map((m) => [m.month, m]));
  const buckets: TimelineBucket[] = Array.from({ length: 12 }, (_, idx) => {
    const mNum = idx + 1;
    const rec = monthMap.get(mNum);
    const total = rec?.tokens ?? 0;
    return {
      key: String(mNum),
      labelKo: MONTH_KO[idx] ?? `${mNum}월`,
      labelEn: MONTH_EN[idx] ?? `M${mNum}`,
      total,
      stacks: rec ? mapByAgentToStacks(rec.byAgent, total) : [],
    };
  });

  return { mode: "monthly", spanDays: 365, buckets, legend };
}

/**
 * Downsamples dense timelines (e.g. 35 daily buckets) into at most `maxBars`
 * proportional buckets without cutting off recent days.
 */
export function resampleTimelineBuckets(buckets: TimelineBucket[], maxBars: number): TimelineBucket[] {
  if (buckets.length <= maxBars || maxBars <= 0) return buckets;
  const out: TimelineBucket[] = [];
  const step = buckets.length / maxBars;

  for (let i = 0; i < maxBars; i++) {
    const start = Math.floor(i * step);
    const end = Math.max(start + 1, Math.floor((i + 1) * step));
    const slice = buckets.slice(start, end);
    const first = slice[0]!;
    const stackMap = new Map<string, { value: number; color: string }>();
    let total = 0;

    for (const b of slice) {
      total += b.total;
      for (const s of b.stacks) {
        const prev = stackMap.get(s.name);
        if (prev) {
          prev.value += s.value;
        } else {
          stackMap.set(s.name, { value: s.value, color: s.color });
        }
      }
    }

    out.push({
      key: first.key,
      labelKo: first.labelKo,
      labelEn: first.labelEn,
      total,
      stacks: [...stackMap.entries()].map(([name, info]) => ({ name, value: info.value, color: info.color })),
    });
  }
  return out;
}

export interface HourSummary {
  peakHour: number;
  peakLabel: string;
  peakPeriodKo: string;
  peakPeriodEn: string;
  quadrants: Array<{ key: string; ko: string; en: string; pct: number }>;
}

export function computeHourSummary(byHour: number[] | undefined): HourSummary | null {
  if (!byHour || byHour.length !== 24) return null;
  const total = byHour.reduce((a, b) => a + b, 0);
  if (total <= 0) return null;

  let peakHour = 0;
  let peakVal = -1;
  byHour.forEach((v, h) => {
    if (v > peakVal) {
      peakVal = v;
      peakHour = h;
    }
  });

  const sumRange = (start: number, end: number) =>
    byHour.slice(start, end + 1).reduce((a, b) => a + b, 0);

  const qRaw = [
    { key: "night", ko: "새벽", en: "Night", val: sumRange(0, 5) },
    { key: "morning", ko: "오전", en: "Morning", val: sumRange(6, 11) },
    { key: "afternoon", ko: "오후", en: "Afternoon", val: sumRange(12, 17) },
    { key: "evening", ko: "저녁", en: "Evening", val: sumRange(18, 23) },
  ];

  const quadrants = qRaw.map((q) => ({
    key: q.key,
    ko: q.ko,
    en: q.en,
    pct: Math.round((q.val / total) * 100),
  }));

  const periodIdx = peakHour < 6 ? 0 : peakHour < 12 ? 1 : peakHour < 18 ? 2 : 3;
  const period = qRaw[periodIdx] ?? qRaw[0]!;

  return {
    peakHour,
    peakLabel: `${String(peakHour).padStart(2, "0")}:00`,
    peakPeriodKo: period.ko,
    peakPeriodEn: period.en,
    quadrants,
  };
}

export interface RecapViewModel {
  year: number;
  locale: Locale;
  handle: string;
  displayName?: string;
  dateSpan: string;
  totalTokensCompact: string;
  totalTokensExact: string;
  metaphor: string;
  cacheHitPct: number | null;
  showCost: boolean;
  showHours: boolean;
  showFocusAreas: boolean;
  apiValueFormatted: string;
  cacheSavedFormatted: string | null;
  timeline: TimelineView;
  hourSummary: HourSummary | null;
  topModelName: string;
  topModelShortName: string;
  topModelShare: number | null;
  observation: string;
  focusAreas: Array<{ label: string; share: number }>;
  methodologyNote: string;
  hasEstimatedSources: boolean;
  sources: string[];
}

export function buildRecapViewModel(
  recap: RecapData,
  locale: Locale,
  visibilityOverride?: Partial<RecapVisibility>,
): RecapViewModel {
  const isKo = locale === "ko";
  const visibility: RecapVisibility = {
    showCost: visibilityOverride?.showCost ?? recap.visibility.showCost,
    showFocusAreas: visibilityOverride?.showFocusAreas ?? recap.visibility.showFocusAreas,
    showHours: visibilityOverride?.showHours ?? recap.visibility.showHours,
  };

  const timeline = buildTimelineView(recap, locale);
  const hourSummary = computeHourSummary(recap.activity.byHour);
  const topModel = recap.breakdown.models[0];
  const topModelName = topModel?.name ?? "AI";
  const topModelShortName = topModelName.replace(/^Claude\s+/i, "").slice(0, 18);
  const cacheHitPct = computeCacheHitPct(recap.tokens);

  const showCost = visibility.showCost && recap.tokens.estimatedApiCostUsd !== undefined;
  const showHours = visibility.showHours && hourSummary !== null && Boolean(recap.activity.byHour);
  const focusAreas = (recap.breakdown.focusAreas ?? []).map((item) => ({
    label: locale === "en" && item.labelEn ? item.labelEn : item.label,
    share: Math.round(item.share),
  }));
  const showFocusAreas = visibility.showFocusAreas && focusAreas.length > 0;

  const observation =
    locale === "en" && recap.narrative?.observationEn
      ? recap.narrative.observationEn
      : recap.narrative?.observation ??
        (isKo
          ? `${recap.activity.activeDays}일 동안 ${formatCompactNumber(recap.tokens.total)} 토큰을 주고받았습니다.`
          : `Exchanged ${formatCompactNumber(recap.tokens.total)} tokens across ${recap.activity.activeDays} active days.`);

  const hasEstimatedSources = Boolean(recap.dataQuality?.estimatedSources?.length);
  const methodologyParts: string[] = [];
  if (recap.tokens.cacheRead > 0) {
    methodologyParts.push(isKo ? "캐시 토큰 포함" : "Incl. prompt cache");
  }
  if (showCost) {
    methodologyParts.push(isKo ? "API 정가 기준 환산" : "List API equivalent");
  }
  if (hasEstimatedSources) {
    methodologyParts.push(isKo ? "일부 웹 내보내기 추산 포함" : "Includes web export estimates");
  }

  return {
    year: recap.year,
    locale,
    handle: recap.profile.handle,
    displayName: recap.profile.displayName,
    dateSpan: formatDateSpan(recap, locale),
    totalTokensCompact: formatCompactNumber(recap.tokens.total),
    totalTokensExact: Math.round(recap.tokens.total).toLocaleString("en-US"),
    metaphor: computeScaleMetaphor(recap.tokens.total, locale),
    cacheHitPct,
    showCost,
    showHours,
    showFocusAreas,
    apiValueFormatted: formatUsd(recap.tokens.estimatedApiCostUsd),
    cacheSavedFormatted:
      recap.tokens.cacheSavingsUsd && recap.tokens.cacheSavingsUsd > 0
        ? formatUsd(recap.tokens.cacheSavingsUsd)
        : null,
    timeline,
    hourSummary,
    topModelName,
    topModelShortName,
    topModelShare: topModel ? Math.round(topModel.share) : null,
    observation,
    focusAreas,
    methodologyNote: methodologyParts.join(" · "),
    hasEstimatedSources,
    sources: recap.sources,
  };
}
