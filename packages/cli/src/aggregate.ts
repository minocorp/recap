import { formatCompactNumber, formatUsd, type RecapData } from "@minocorp/recap-schema";
import { estimateEventCost } from "./pricing.js";
import type { NormalizedEvent } from "./types.js";

function toLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function computeLongestStreak(sortedDates: string[]): number {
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
}

export interface AggregateOutput {
  recap: RecapData;
  digestMarkdown: string;
}

export function aggregateEvents(input: AggregateInput): AggregateOutput {
  const { events, year, handle, locale, git } = input;

  let totalInput = 0;
  let totalOutput = 0;
  let totalCacheRead = 0;
  let totalCacheWrite = 0;
  let totalCostUsd = 0;
  let totalCacheSavingsUsd = 0;
  let totalPrompts = 0;

  const allSessions = new Set<string>();
  const sources = new Set<string>();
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
  const promptSamples: string[] = [];

  for (const ev of events) {
    const sessionKey = `${ev.agent}:${ev.sessionId}`;
    allSessions.add(sessionKey);
    sources.add(ev.agent);

    if (ev.isUserPrompt) {
      totalPrompts += 1;
      if (ev.promptSnippet && promptSamples.length < 30 && ev.promptSnippet.length >= 8) {
        promptSamples.push(ev.promptSnippet);
      }
      if (ev.projectHint && ev.promptSnippet) {
        const proj = projectMap.get(ev.projectHint) ?? { tokens: 0, sessions: new Set(), samples: [] };
        proj.sessions.add(sessionKey);
        if (proj.samples.length < 3 && ev.promptSnippet.length >= 8) {
          proj.samples.push(ev.promptSnippet);
        }
        projectMap.set(ev.projectHint, proj);
      }
    }

    const evTotal = ev.inputTokens + ev.outputTokens + ev.cacheReadTokens + ev.cacheWriteTokens;
    const isoDate = toLocalIsoDate(ev.timestamp);
    const month = ev.timestamp.getMonth() + 1;
    const hour = ev.timestamp.getHours();
    const weekday = ev.timestamp.getDay();

    // Weight hours/weekdays by tokens when present, else 1 per prompt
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

  const recap: RecapData = {
    schemaVersion: "1.0",
    year,
    locale,
    generatedAt: new Date().toISOString(),
    profile: { handle },
    visibility: {
      showCost: true,
      showFocusAreas: true,
      showHours: true,
    },
    sources: [...sources],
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
      byHour,
      byWeekday,
    },
    breakdown: {
      agents,
      models,
      ...(git ? { git } : {}),
    },
  };

  // Build compact redacted digest.md (5-12KB) so the user's agent can write grounded narrative & focusAreas
  const topProjects = [...projectMap.entries()]
    .sort((a, b) => b[1].tokens - a[1].tokens || b[1].sessions.size - a[1].sessions.size)
    .slice(0, 8);

  const peakHour = byHour.indexOf(Math.max(...byHour));

  const digestLines: string[] = [
    `# Recap ${year} Local Digest (Redacted)`,
    "",
    "> Secrets, keys, emails, and home paths have been redacted.",
    "> Use this digest to write `breakdown.focusAreas` (abstract work domains, NOT private repo names) and `narrative.observation` (1-2 concise, grounded sentences without flattery).",
    "",
    "## Quantitative Summary",
    `- Total tokens: ${formatCompactNumber(totalTokens)} (${totalTokens.toLocaleString("en-US")})`,
    `- Est. API value: ${formatUsd(totalCostUsd)} (Cache saved: ${formatUsd(totalCacheSavingsUsd)})`,
    `- Active span: ${sortedDates[0] ?? "N/A"} to ${sortedDates[sortedDates.length - 1] ?? "N/A"} (${sortedDates.length} active days, ${longestStreakDays}d longest streak)`,
    `- Sessions: ${allSessions.size}, Prompts: ${totalPrompts}`,
    `- Peak hour: ${String(peakHour).padStart(2, "0")}:00`,
    peakDay ? `- Peak day: ${peakDay.date} (${formatCompactNumber(peakDay.tokens)} tokens, ${peakDay.sessions} sessions)` : "- Peak day: N/A",
    "",
    "## Agents",
    ...agents.map((a) => `- ${a.name}: ${formatCompactNumber(a.tokens)} (${a.share}%, ${a.sessions} sessions)`),
    "",
    "## Top Models",
    ...models.slice(0, 8).map((m) => `- ${m.name}: ${formatCompactNumber(m.tokens)} (${m.share}%)`),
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
    "## Sampled Prompt Snippets (Redacted)",
    ...(promptSamples.slice(0, 12).map((s) => `- "${s}"`)),
  ];

  return {
    recap,
    digestMarkdown: `${digestLines.join("\n")}\n`,
  };
}
