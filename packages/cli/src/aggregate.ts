import { formatCompactNumber, formatUsd, sanitizeHandle, type RecapData } from "@minocorp/recap-schema";
import { estimateEventCost } from "./pricing.js";
import type { NormalizedEvent } from "./types.js";

function toLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function computeLongestStreak(sortedDates: string[]): number {
  if (sortedDates.length === 0) return 0;
  let longest = 1;
  let current = 1;

  for (let i = 1; i < sortedDates.length; i++) {
    const prev = Date.parse(`${sortedDates[i - 1]}T00:00:00Z`);
    const cur = Date.parse(`${sortedDates[i]}T00:00:00Z`);
    const diffDays = Math.round((cur - prev) / 86_400_000);
    if (diffDays === 1) {
      current += 1;
      if (current > longest) longest = current;
    } else if (diffDays > 1) {
      current = 1;
    }
  }
  return longest;
}

export interface AggregateInput {
  events: NormalizedEvent[];
  year: number;
  handle: string;
  locale: "ko" | "en";
  git?: { commits: number; repos: number };
  includePromptSamples?: boolean;
}

export interface AggregateOutput {
  recap: RecapData;
  digestMarkdown: string;
}

export function aggregateEvents(input: AggregateInput): AggregateOutput {
  const { events, year, locale, git } = input;
  const handle = sanitizeHandle(input.handle);
  const includePrompts = input.includePromptSamples ?? true;

  let totalInput = 0;
  let totalOutput = 0;
  let totalCacheRead = 0;
  let totalCacheWrite = 0;
  let totalCostUsd = 0;
  let totalCacheSavingsUsd = 0;
  let totalPrompts = 0;

  const allSessions = new Set<string>();
  const sources = new Set<string>();
  const exactSources = new Set<string>();
  const estimatedSources = new Set<string>();
  const unpricedModels = new Set<string>();

  const byHour = new Array<number>(24).fill(0);
  const byWeekday = new Array<number>(7).fill(0);

  const dayMap = new Map<
    string,
    { tokens: number; sessions: Set<string>; byAgent: Map<string, number> }
  >();
  const monthMap = new Map<
    number,
    { tokens: number; sessions: Set<string>; byAgent: Map<string, number> }
  >();
  const agentMap = new Map<string, { tokens: number; sessions: Set<string> }>();
  const modelMap = new Map<string, { provider: string; tokens: number; costUsd: number }>();
  const projectMap = new Map<string, { tokens: number; sessions: Set<string>; samples: string[] }>();
  const promptsByMonth = new Map<number, string[]>();

  for (const ev of events) {
    const sessionKey = `${ev.agent}:${ev.sessionId}`;
    allSessions.add(sessionKey);
    sources.add(ev.agent);

    const evTotal = ev.inputTokens + ev.outputTokens + ev.cacheReadTokens + ev.cacheWriteTokens;
    if (evTotal > 0) {
      if (ev.isEstimated) estimatedSources.add(ev.agent);
      else exactSources.add(ev.agent);
    }

    const month = ev.timestamp.getMonth() + 1;

    if (ev.isUserPrompt) {
      totalPrompts += 1;
      if (includePrompts && ev.promptSnippet && ev.promptSnippet.length >= 8) {
        const mList = promptsByMonth.get(month) ?? [];
        if (mList.length < 4) {
          mList.push(ev.promptSnippet);
          promptsByMonth.set(month, mList);
        }
      }
      if (ev.projectHint && includePrompts && ev.promptSnippet) {
        const proj = projectMap.get(ev.projectHint) ?? { tokens: 0, sessions: new Set(), samples: [] };
        proj.sessions.add(sessionKey);
        if (proj.samples.length < 3 && ev.promptSnippet.length >= 8) {
          proj.samples.push(ev.promptSnippet);
        }
        projectMap.set(ev.projectHint, proj);
      }
    }

    const isoDate = toLocalIsoDate(ev.timestamp);
    const hour = ev.timestamp.getHours();
    const weekday = ev.timestamp.getDay();

    const weight = evTotal > 0 ? evTotal : ev.isUserPrompt ? 1 : 0;
    byHour[hour] = (byHour[hour] ?? 0) + weight;
    byWeekday[weekday] = (byWeekday[weekday] ?? 0) + weight;

    const dEntry = dayMap.get(isoDate) ?? { tokens: 0, sessions: new Set(), byAgent: new Map() };
    dEntry.tokens += evTotal;
    dEntry.sessions.add(sessionKey);
    if (evTotal > 0) {
      dEntry.byAgent.set(ev.agent, (dEntry.byAgent.get(ev.agent) ?? 0) + evTotal);
    }
    dayMap.set(isoDate, dEntry);

    const mEntry = monthMap.get(month) ?? { tokens: 0, sessions: new Set(), byAgent: new Map() };
    mEntry.tokens += evTotal;
    mEntry.sessions.add(sessionKey);
    if (evTotal > 0) {
      mEntry.byAgent.set(ev.agent, (mEntry.byAgent.get(ev.agent) ?? 0) + evTotal);
    }
    monthMap.set(month, mEntry);

    const aEntry = agentMap.get(ev.agent) ?? { tokens: 0, sessions: new Set() };
    aEntry.tokens += evTotal;
    aEntry.sessions.add(sessionKey);
    agentMap.set(ev.agent, aEntry);

    if (ev.projectHint) {
      const proj = projectMap.get(ev.projectHint) ?? { tokens: 0, sessions: new Set(), samples: [] };
      proj.tokens += evTotal;
      proj.sessions.add(sessionKey);
      projectMap.set(ev.projectHint, proj);
    }

    if (evTotal > 0) {
      totalInput += ev.inputTokens;
      totalOutput += ev.outputTokens;
      totalCacheRead += ev.cacheReadTokens;
      totalCacheWrite += ev.cacheWriteTokens;

      const { costUsd, cacheSavingsUsd, pricing } = estimateEventCost(
        ev.model,
        ev.inputTokens,
        ev.outputTokens,
        ev.cacheReadTokens,
        ev.cacheWriteTokens,
      );
      if (!pricing.matched) {
        unpricedModels.add(pricing.displayName);
      }
      totalCostUsd += costUsd;
      totalCacheSavingsUsd += cacheSavingsUsd;

      const mKey = pricing.displayName;
      const modEntry = modelMap.get(mKey) ?? { provider: pricing.provider, tokens: 0, costUsd: 0 };
      modEntry.tokens += evTotal;
      modEntry.costUsd += costUsd;
      modelMap.set(mKey, modEntry);
    }
  }

  const totalTokens = totalInput + totalOutput + totalCacheRead + totalCacheWrite;
  const sortedDates = [...dayMap.keys()].sort();
  const longestStreakDays = computeLongestStreak(sortedDates);

  let peakDay: RecapData["activity"]["peakDay"];
  for (const [date, entry] of dayMap.entries()) {
    if (!peakDay || entry.tokens > peakDay.tokens) {
      peakDay = { date, tokens: entry.tokens, sessions: entry.sessions.size };
    }
  }

  const byMonth: RecapData["activity"]["byMonth"] = [];
  for (let m = 1; m <= 12; m++) {
    const entry = monthMap.get(m);
    if (!entry) continue;
    byMonth.push({
      month: m,
      tokens: entry.tokens,
      sessions: entry.sessions.size,
      byAgent: Object.fromEntries(entry.byAgent.entries()),
    });
  }

  const byDay: RecapData["activity"]["byDay"] = sortedDates.map((date) => {
    const entry = dayMap.get(date)!;
    return {
      date,
      tokens: entry.tokens,
      sessions: entry.sessions.size,
      byAgent: Object.fromEntries(entry.byAgent.entries()),
    };
  });

  const agentSum = [...agentMap.values()].reduce((acc, a) => acc + a.tokens, 0) || 1;
  const agents = [...agentMap.entries()]
    .sort((a, b) => b[1].tokens - a[1].tokens)
    .map(([name, val]) => ({
      name,
      tokens: val.tokens,
      sessions: val.sessions.size,
      share: Math.round((val.tokens / agentSum) * 1000) / 10,
    }));

  const modelSum = [...modelMap.values()].reduce((acc, m) => acc + m.tokens, 0) || 1;
  const models = [...modelMap.entries()]
    .sort((a, b) => b[1].tokens - a[1].tokens)
    .map(([name, val]) => ({
      name,
      provider: val.provider,
      tokens: val.tokens,
      costUsd: Math.round(val.costUsd * 100) / 100,
      share: Math.round((val.tokens / modelSum) * 1000) / 10,
    }));

  const hasHourData = byHour.some((v) => v > 0);
  const hasWeekdayData = byWeekday.some((v) => v > 0);

  const recap: RecapData = {
    schemaVersion: "1.0",
    year,
    locale,
    generatedAt: new Date().toISOString(),
    profile: { handle },
    visibility: {
      showCost: totalCostUsd > 0,
      showFocusAreas: true,
      showHours: hasHourData,
    },
    sources: [...sources],
    dataQuality: {
      exactSources: [...exactSources],
      estimatedSources: [...estimatedSources],
      unpricedModels: [...unpricedModels],
    },
    tokens: {
      input: totalInput,
      output: totalOutput,
      cacheRead: totalCacheRead,
      cacheWrite: totalCacheWrite,
      total: totalTokens,
      estimatedApiCostUsd: Math.round(totalCostUsd * 100) / 100,
      cacheSavingsUsd: Math.round(totalCacheSavingsUsd * 100) / 100,
    },
    activity: {
      firstActiveDate: sortedDates[0],
      lastActiveDate: sortedDates[sortedDates.length - 1],
      activeDays: sortedDates.length,
      totalSessions: allSessions.size,
      totalPrompts,
      longestStreakDays,
      peakDay,
      byMonth,
      byDay,
      ...(hasHourData ? { byHour } : {}),
      ...(hasWeekdayData ? { byWeekday } : {}),
    },
    breakdown: {
      agents,
      models,
      ...(git ? { git } : {}),
    },
  };

  // Stratified prompt samples across months (max 16)
  const stratifiedSamples: string[] = [];
  for (let m = 1; m <= 12; m++) {
    const items = promptsByMonth.get(m);
    if (!items) continue;
    for (const s of items.slice(0, 2)) {
      if (stratifiedSamples.length < 16) stratifiedSamples.push(`[M${String(m).padStart(2, "0")}] ${s}`);
    }
  }

  const topProjects = [...projectMap.entries()]
    .sort((a, b) => b[1].tokens - a[1].tokens || b[1].sessions.size - a[1].sessions.size)
    .slice(0, 8);

  const peakHourLabel = hasHourData
    ? `${String(byHour.indexOf(Math.max(...byHour))).padStart(2, "0")}:00`
    : "N/A";

  const digestLines: string[] = [
    `# Recap ${year} Local Digest (Redacted)`,
    "",
    "> Secrets, keys, connection URIs, IPs, emails, and home paths have been redacted.",
    "> Use this digest to write `breakdown.focusAreas` (abstract work domains, NOT private repo names) and `narrative.observation` (1-2 concise, grounded sentences without flattery).",
    "",
    "## Quantitative Summary",
    `- Total tokens: ${formatCompactNumber(totalTokens)} (${totalTokens.toLocaleString("en-US")})`,
    `- Est. API value: ${formatUsd(totalCostUsd)} (Cache saved: ${formatUsd(totalCacheSavingsUsd)})`,
    `- Active span: ${sortedDates[0] ?? "N/A"} to ${sortedDates[sortedDates.length - 1] ?? "N/A"} (${sortedDates.length} active days, ${longestStreakDays}d longest streak)`,
    `- Sessions: ${allSessions.size}, Prompts: ${totalPrompts}`,
    `- Peak hour: ${peakHourLabel}`,
    peakDay ? `- Peak day: ${peakDay.date} (${formatCompactNumber(peakDay.tokens)} tokens, ${peakDay.sessions} sessions)` : "- Peak day: N/A",
    ...(estimatedSources.size > 0 ? [`- Estimated (char-based) sources: ${[...estimatedSources].join(", ")}`] : []),
    ...(unpricedModels.size > 0 ? [`- Unpriced models (excluded from USD): ${[...unpricedModels].join(", ")}`] : []),
    "",
    "## Agents",
    ...(agents.length > 0
      ? agents.map((a) => `- ${a.name}: ${formatCompactNumber(a.tokens)} (${a.share}%, ${a.sessions} sessions)`)
      : ["- No agent activity detected."]),
    "",
    "## Top Models",
    ...(models.length > 0
      ? models.slice(0, 8).map((m) => `- ${m.name}: ${formatCompactNumber(m.tokens)} (${m.share}%)`)
      : ["- No model usage detected."]),
    "",
    "## Local Project Hints (Abstract these into share-safe focusAreas before publishing)",
    ...(topProjects.length > 0
      ? topProjects.map(([name, info]) => {
          const share = totalTokens > 0 ? Math.round((info.tokens / totalTokens) * 100) : 0;
          const samplesStr = info.samples.length > 0 ? ` | samples: ${info.samples.map((s) => `"${s}"`).join("; ")}` : "";
          return `- ${name}: ~${share}% (${info.sessions.size} sessions)${samplesStr}`;
        })
      : ["- No project folder metadata detected."]),
    "",
    ...(includePrompts
      ? [
          "## Sampled Prompt Snippets (Stratified Across Year, Redacted)",
          ...(stratifiedSamples.length > 0 ? stratifiedSamples.map((s) => `- "${s}"`) : ["- No prompt snippets captured."]),
        ]
      : ["## Sampled Prompt Snippets", "- Disabled via --no-prompts."]),
  ];

  return {
    recap,
    digestMarkdown: `${digestLines.join("\n")}\n`,
  };
}

/**
 * Deterministically merges multiple RecapData drafts (e.g., work + personal laptops)
 * for the same year into a single combined RecapData payload.
 */
export function mergeRecaps(
  recaps: RecapData[],
  overrides?: { handle?: string; locale?: "ko" | "en" },
): RecapData {
  if (recaps.length === 0) {
    throw new Error("mergeRecaps requires at least one recap.");
  }
  const primary = recaps[0]!;
  const year = primary.year;

  let input = 0;
  let output = 0;
  let cacheRead = 0;
  let cacheWrite = 0;
  let estimatedApiCostUsd = 0;
  let cacheSavingsUsd = 0;
  let totalSessions = 0;
  let totalPrompts = 0;
  let gitCommits = 0;
  let gitRepos = 0;

  const sources = new Set<string>();
  const exactSources = new Set<string>();
  const estimatedSources = new Set<string>();
  const unpricedModels = new Set<string>();

  const byHour = new Array<number>(24).fill(0);
  const byWeekday = new Array<number>(7).fill(0);
  const dayMap = new Map<string, { tokens: number; sessions: number; byAgent: Record<string, number> }>();
  const monthMap = new Map<number, { tokens: number; sessions: number; byAgent: Record<string, number> }>();
  const agentMap = new Map<string, { tokens: number; sessions: number }>();
  const modelMap = new Map<string, { provider?: string; tokens: number; costUsd: number }>();

  for (const r of recaps) {
    input += r.tokens.input;
    output += r.tokens.output;
    cacheRead += r.tokens.cacheRead;
    cacheWrite += r.tokens.cacheWrite;
    estimatedApiCostUsd += r.tokens.estimatedApiCostUsd ?? 0;
    cacheSavingsUsd += r.tokens.cacheSavingsUsd ?? 0;
    totalSessions += r.activity.totalSessions;
    totalPrompts += r.activity.totalPrompts;
    if (r.breakdown.git) {
      gitCommits += r.breakdown.git.commits;
      gitRepos += r.breakdown.git.repos;
    }

    for (const s of r.sources) sources.add(s);
    for (const s of r.dataQuality?.exactSources ?? []) exactSources.add(s);
    for (const s of r.dataQuality?.estimatedSources ?? []) estimatedSources.add(s);
    for (const m of r.dataQuality?.unpricedModels ?? []) unpricedModels.add(m);

    r.activity.byHour?.forEach((v, i) => {
      byHour[i] = (byHour[i] ?? 0) + v;
    });
    r.activity.byWeekday?.forEach((v, i) => {
      byWeekday[i] = (byWeekday[i] ?? 0) + v;
    });

    for (const d of r.activity.byDay) {
      const prev = dayMap.get(d.date) ?? { tokens: 0, sessions: 0, byAgent: {} };
      prev.tokens += d.tokens;
      prev.sessions += d.sessions;
      for (const [ag, val] of Object.entries(d.byAgent)) {
        prev.byAgent[ag] = (prev.byAgent[ag] ?? 0) + val;
      }
      dayMap.set(d.date, prev);
    }

    for (const m of r.activity.byMonth) {
      const prev = monthMap.get(m.month) ?? { tokens: 0, sessions: 0, byAgent: {} };
      prev.tokens += m.tokens;
      prev.sessions += m.sessions;
      for (const [ag, val] of Object.entries(m.byAgent)) {
        prev.byAgent[ag] = (prev.byAgent[ag] ?? 0) + val;
      }
      monthMap.set(m.month, prev);
    }

    for (const a of r.breakdown.agents) {
      const prev = agentMap.get(a.name) ?? { tokens: 0, sessions: 0 };
      prev.tokens += a.tokens;
      prev.sessions += a.sessions;
      agentMap.set(a.name, prev);
    }

    for (const m of r.breakdown.models) {
      const prev = modelMap.get(m.name) ?? { provider: m.provider, tokens: 0, costUsd: 0 };
      prev.tokens += m.tokens;
      prev.costUsd += m.costUsd ?? 0;
      modelMap.set(m.name, prev);
    }
  }

  const total = input + output + cacheRead + cacheWrite;
  const sortedDates = [...dayMap.keys()].sort();
  const longestStreakDays = computeLongestStreak(sortedDates);

  let peakDay: RecapData["activity"]["peakDay"];
  for (const [date, val] of dayMap.entries()) {
    if (!peakDay || val.tokens > peakDay.tokens) {
      peakDay = { date, tokens: val.tokens, sessions: val.sessions };
    }
  }

  const agentSum = [...agentMap.values()].reduce((acc, a) => acc + a.tokens, 0) || 1;
  const agents = [...agentMap.entries()]
    .sort((a, b) => b[1].tokens - a[1].tokens)
    .map(([name, val]) => ({
      name,
      tokens: val.tokens,
      sessions: val.sessions,
      share: Math.round((val.tokens / agentSum) * 1000) / 10,
    }));

  const modelSum = [...modelMap.values()].reduce((acc, m) => acc + m.tokens, 0) || 1;
  const models = [...modelMap.entries()]
    .sort((a, b) => b[1].tokens - a[1].tokens)
    .map(([name, val]) => ({
      name,
      ...(val.provider ? { provider: val.provider } : {}),
      tokens: val.tokens,
      costUsd: Math.round(val.costUsd * 100) / 100,
      share: Math.round((val.tokens / modelSum) * 1000) / 10,
    }));

  const hasHourData = byHour.some((v) => v > 0);
  const hasWeekdayData = byWeekday.some((v) => v > 0);

  return {
    schemaVersion: "1.0",
    year,
    locale: overrides?.locale ?? primary.locale,
    generatedAt: new Date().toISOString(),
    profile: {
      handle: sanitizeHandle(overrides?.handle ?? primary.profile.handle),
      ...(primary.profile.displayName ? { displayName: primary.profile.displayName } : {}),
    },
    visibility: primary.visibility,
    sources: [...sources],
    dataQuality: {
      exactSources: [...exactSources],
      estimatedSources: [...estimatedSources],
      unpricedModels: [...unpricedModels],
      mergedMachines: recaps.length,
    },
    tokens: {
      input,
      output,
      cacheRead,
      cacheWrite,
      total,
      estimatedApiCostUsd: Math.round(estimatedApiCostUsd * 100) / 100,
      cacheSavingsUsd: Math.round(cacheSavingsUsd * 100) / 100,
    },
    activity: {
      firstActiveDate: sortedDates[0],
      lastActiveDate: sortedDates[sortedDates.length - 1],
      activeDays: sortedDates.length,
      totalSessions,
      totalPrompts,
      longestStreakDays,
      peakDay,
      byMonth: [...monthMap.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([month, val]) => ({ month, ...val })),
      byDay: sortedDates.map((date) => ({ date, ...dayMap.get(date)! })),
      ...(hasHourData ? { byHour } : {}),
      ...(hasWeekdayData ? { byWeekday } : {}),
    },
    breakdown: {
      agents,
      models,
      ...(primary.breakdown.focusAreas ? { focusAreas: primary.breakdown.focusAreas } : {}),
      ...(gitCommits > 0 ? { git: { commits: gitCommits, repos: gitRepos } } : {}),
    },
    ...(primary.narrative ? { narrative: primary.narrative } : {}),
  };
}
