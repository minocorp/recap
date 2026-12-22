export interface ModelPricing {
  displayName: string;
  provider: string;
  /** USD per 1M tokens */
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}

interface PricingRule {
  match: RegExp;
  pricing: ModelPricing;
}

const PRICING_RULES: PricingRule[] = [
  // Anthropic Claude
  {
    match: /claude[-_ ]?opus[-_ ]?4[._-]?6|opus[-_ ]?4\.6/i,
    pricing: { displayName: "Claude Opus 4.6", provider: "Anthropic", input: 15, output: 75, cacheRead: 1.5, cacheWrite: 18.75 },
  },
  {
    match: /claude[-_ ]?opus[-_ ]?4[._-]?5|opus[-_ ]?4\.5/i,
    pricing: { displayName: "Claude Opus 4.5", provider: "Anthropic", input: 15, output: 75, cacheRead: 1.5, cacheWrite: 18.75 },
  },
  {
    match: /claude[-_ ]?opus/i,
    pricing: { displayName: "Claude Opus", provider: "Anthropic", input: 15, output: 75, cacheRead: 1.5, cacheWrite: 18.75 },
  },
  {
    match: /claude[-_ ]?sonnet[-_ ]?4[._-]?6|sonnet[-_ ]?4\.6/i,
    pricing: { displayName: "Claude Sonnet 4.6", provider: "Anthropic", input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 },
  },
  {
    match: /claude[-_ ]?sonnet[-_ ]?4[._-]?5|sonnet[-_ ]?4\.5/i,
    pricing: { displayName: "Claude Sonnet 4.5", provider: "Anthropic", input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 },
  },
  {
    match: /claude[-_ ]?(3[._-]?7[-_ ]?)?sonnet/i,
    pricing: { displayName: "Claude Sonnet", provider: "Anthropic", input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 },
  },
  {
    match: /claude[-_ ]?haiku/i,
    pricing: { displayName: "Claude Haiku", provider: "Anthropic", input: 0.8, output: 4, cacheRead: 0.08, cacheWrite: 1 },
  },

  // OpenAI GPT / Codex / o-series
  {
    match: /gpt[-_ ]?5[._-]?3[-_ ]?codex/i,
    pricing: { displayName: "GPT-5.3 Codex", provider: "OpenAI", input: 2.5, output: 10, cacheRead: 0.25, cacheWrite: 2.5 },
  },
  {
    match: /gpt[-_ ]?5[._-]?2[-_ ]?codex|codex/i,
    pricing: { displayName: "GPT-5 Codex", provider: "OpenAI", input: 2.5, output: 10, cacheRead: 0.25, cacheWrite: 2.5 },
  },
  {
    match: /gpt[-_ ]?5[-_ ]?mini/i,
    pricing: { displayName: "GPT-5 Mini", provider: "OpenAI", input: 0.4, output: 1.6, cacheRead: 0.04, cacheWrite: 0.4 },
  },
  {
    match: /gpt[-_ ]?5/i,
    pricing: { displayName: "GPT-5", provider: "OpenAI", input: 2.5, output: 10, cacheRead: 0.25, cacheWrite: 2.5 },
  },
  {
    match: /\bo3\b|\bo4[-_ ]?mini\b/i,
    pricing: { displayName: "OpenAI o-series", provider: "OpenAI", input: 2, output: 8, cacheRead: 0.5, cacheWrite: 2 },
  },
  {
    match: /gpt[-_ ]?4o/i,
    pricing: { displayName: "GPT-4o", provider: "OpenAI", input: 2.5, output: 10, cacheRead: 1.25, cacheWrite: 2.5 },
  },

  // Google Gemini
  {
    match: /gemini[-_ ]?3[._-]?pro/i,
    pricing: { displayName: "Gemini 3 Pro", provider: "Google", input: 2, output: 12, cacheRead: 0.2, cacheWrite: 2 },
  },
  {
    match: /gemini[-_ ]?3[._-]?flash/i,
    pricing: { displayName: "Gemini 3 Flash", provider: "Google", input: 0.3, output: 1.2, cacheRead: 0.03, cacheWrite: 0.3 },
  },
  {
    match: /gemini[-_ ]?2[._-]?5[-_ ]?pro/i,
    pricing: { displayName: "Gemini 2.5 Pro", provider: "Google", input: 1.25, output: 10, cacheRead: 0.31, cacheWrite: 1.25 },
  },
  {
    match: /gemini[-_ ]?2[._-]?5[-_ ]?flash|gemini[-_ ]?flash/i,
    pricing: { displayName: "Gemini Flash", provider: "Google", input: 0.15, output: 0.6, cacheRead: 0.04, cacheWrite: 0.15 },
  },
  {
    match: /gemini/i,
    pricing: { displayName: "Gemini", provider: "Google", input: 1.25, output: 8, cacheRead: 0.25, cacheWrite: 1.25 },
  },

  // DeepSeek / Qwen / Kimi
  {
    match: /deepseek/i,
    pricing: { displayName: "DeepSeek", provider: "DeepSeek", input: 0.27, output: 1.1, cacheRead: 0.07, cacheWrite: 0.27 },
  },
  {
    match: /qwen/i,
    pricing: { displayName: "Qwen", provider: "Alibaba", input: 0.4, output: 1.2, cacheRead: 0.1, cacheWrite: 0.4 },
  },
  {
    match: /kimi/i,
    pricing: { displayName: "Kimi", provider: "Moonshot", input: 0.6, output: 2.5, cacheRead: 0.15, cacheWrite: 0.6 },
  },
];

const DEFAULT_PRICING: ModelPricing = {
  displayName: "Unknown Model",
  provider: "Other",
  input: 2.0,
  output: 8.0,
  cacheRead: 0.2,
  cacheWrite: 2.0,
};

export function resolveModelPricing(rawModel: string): ModelPricing {
  const cleaned = rawModel.trim();
  if (!cleaned) return DEFAULT_PRICING;
  for (const rule of PRICING_RULES) {
    if (rule.match.test(cleaned)) {
      return rule.pricing;
    }
  }
  return {
    ...DEFAULT_PRICING,
    displayName: cleaned.replace(/^models\//, "").slice(0, 48),
  };
}

export function estimateEventCost(
  rawModel: string,
  inputTokens: number,
  outputTokens: number,
  cacheReadTokens: number,
  cacheWriteTokens: number,
): { costUsd: number; cacheSavingsUsd: number; pricing: ModelPricing } {
  const pricing = resolveModelPricing(rawModel);
  const M = 1_000_000;
  const costUsd =
    (inputTokens / M) * pricing.input +
    (outputTokens / M) * pricing.output +
    (cacheReadTokens / M) * pricing.cacheRead +
    (cacheWriteTokens / M) * pricing.cacheWrite;

  const cacheSavingsUsd =
    cacheReadTokens > 0
      ? (cacheReadTokens / M) * Math.max(0, pricing.input - pricing.cacheRead)
      : 0;

  return { costUsd, cacheSavingsUsd, pricing };
}
