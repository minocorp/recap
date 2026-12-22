export interface ModelPricing {
  displayName: string;
  provider: string;
  /** USD per 1M tokens */
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
  matched?: boolean;
}

interface PricingRule {
  match: RegExp;
  pricing: ModelPricing;
}

const PRICING_RULES: PricingRule[] = [
  // Anthropic Claude 5.x & Fable (2026)
  {
    match: /claude[-_ ]?fable[-_ ]?5[._-]?2|fable[-_ ]?5\.2|claude[-_ ]?fable/i,
    pricing: { displayName: "Claude Fable 5.2", provider: "Anthropic", input: 8, output: 40, cacheRead: 0.4, cacheWrite: 10, matched: true },
  },
  {
    match: /claude[-_ ]?opus[-_ ]?5[._-]?6|opus[-_ ]?5\.6/i,
    pricing: { displayName: "Claude Opus 5.6", provider: "Anthropic", input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5, matched: true },
  },
  {
    match: /claude[-_ ]?opus[-_ ]?5[._-]?5|opus[-_ ]?5\.5|claude[-_ ]?opus[-_ ]?5\b/i,
    pricing: { displayName: "Claude Opus 5.5", provider: "Anthropic", input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5, matched: true },
  },
  {
    match: /claude[-_ ]?sonnet[-_ ]?5[._-]?6|sonnet[-_ ]?5\.6/i,
    pricing: { displayName: "Claude Sonnet 5.6", provider: "Anthropic", input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5, matched: true },
  },
  {
    match: /claude[-_ ]?sonnet[-_ ]?5[._-]?5|sonnet[-_ ]?5\.5|claude[-_ ]?sonnet[-_ ]?5\b/i,
    pricing: { displayName: "Claude Sonnet 5.5", provider: "Anthropic", input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5, matched: true },
  },
  {
    match: /claude[-_ ]?haiku[-_ ]?5[._-]?5|haiku[-_ ]?5\.5|claude[-_ ]?haiku[-_ ]?5\b/i,
    pricing: { displayName: "Claude Haiku 5.5", provider: "Anthropic", input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125, matched: true },
  },

  // Anthropic Claude 4.x (earlier 2026 / legacy)
  {
    match: /claude[-_ ]?opus[-_ ]?4[._-]?6|opus[-_ ]?4\.6/i,
    pricing: { displayName: "Claude Opus 4.6", provider: "Anthropic", input: 5, output: 25, cacheRead: 0.5, cacheWrite: 6.25, matched: true },
  },
  {
    match: /claude[-_ ]?opus[-_ ]?4[._-]?5|opus[-_ ]?4\.5/i,
    pricing: { displayName: "Claude Opus 4.5", provider: "Anthropic", input: 5, output: 25, cacheRead: 0.5, cacheWrite: 6.25, matched: true },
  },
  {
    match: /claude[-_ ]?opus/i,
    pricing: { displayName: "Claude Opus", provider: "Anthropic", input: 15, output: 75, cacheRead: 1.5, cacheWrite: 18.75, matched: true },
  },
  {
    match: /claude[-_ ]?sonnet[-_ ]?4[._-]?6|sonnet[-_ ]?4\.6/i,
    pricing: { displayName: "Claude Sonnet 4.6", provider: "Anthropic", input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75, matched: true },
  },
  {
    match: /claude[-_ ]?sonnet[-_ ]?4[._-]?5|sonnet[-_ ]?4\.5/i,
    pricing: { displayName: "Claude Sonnet 4.5", provider: "Anthropic", input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75, matched: true },
  },
  {
    match: /claude[-_ ]?(3[._-]?7[-_ ]?)?sonnet/i,
    pricing: { displayName: "Claude Sonnet", provider: "Anthropic", input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75, matched: true },
  },
  {
    match: /claude[-_ ]?haiku[-_ ]?4[._-]?5/i,
    pricing: { displayName: "Claude Haiku 4.5", provider: "Anthropic", input: 1, output: 5, cacheRead: 0.1, cacheWrite: 1.25, matched: true },
  },
  {
    match: /claude[-_ ]?haiku/i,
    pricing: { displayName: "Claude Haiku", provider: "Anthropic", input: 0.8, output: 4, cacheRead: 0.08, cacheWrite: 1, matched: true },
  },

  // OpenAI GPT-6 Family (2026)
  {
    match: /gpt[-_ ]?6[._-]?3[-_ ]?astra/i,
    pricing: { displayName: "GPT-6.3 Astra", provider: "OpenAI", input: 8, output: 40, cacheRead: 0.4, cacheWrite: 8, matched: true },
  },
  {
    match: /gpt[-_ ]?6[._-]?2[-_ ]?astra|gpt[-_ ]?6.*astra/i,
    pricing: { displayName: "GPT-6.2 Astra", provider: "OpenAI", input: 8, output: 40, cacheRead: 0.4, cacheWrite: 8, matched: true },
  },
  {
    match: /gpt[-_ ]?6[._-]?2[-_ ]?sol|gpt[-_ ]?6.*sol/i,
    pricing: { displayName: "GPT-6.2 Sol", provider: "OpenAI", input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2, matched: true },
  },
  {
    match: /gpt[-_ ]?6[._-]?1[-_ ]?terra|gpt[-_ ]?6.*terra/i,
    pricing: { displayName: "GPT-6.1 Terra", provider: "OpenAI", input: 1, output: 5, cacheRead: 0.1, cacheWrite: 1, matched: true },
  },
  {
    match: /gpt[-_ ]?6[-_ ]?luna/i,
    pricing: { displayName: "GPT-6 Luna", provider: "OpenAI", input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.1, matched: true },
  },
  {
    match: /gpt[-_ ]?6/i,
    pricing: { displayName: "GPT-6", provider: "OpenAI", input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2, matched: true },
  },

  // OpenAI GPT-5.x, Codex, & o-series
  {
    match: /gpt[-_ ]?5[._-]?6[-_ ]?sol/i,
    pricing: { displayName: "GPT-5.6 Sol", provider: "OpenAI", input: 4, output: 20, cacheRead: 0.4, cacheWrite: 4, matched: true },
  },
  {
    match: /gpt[-_ ]?5[._-]?6[-_ ]?terra/i,
    pricing: { displayName: "GPT-5.6 Terra", provider: "OpenAI", input: 2, output: 12, cacheRead: 0.2, cacheWrite: 2, matched: true },
  },
  {
    match: /gpt[-_ ]?5[._-]?6[-_ ]?luna/i,
    pricing: { displayName: "GPT-5.6 Luna", provider: "OpenAI", input: 0.2, output: 1.2, cacheRead: 0.02, cacheWrite: 0.2, matched: true },
  },
  {
    match: /gpt[-_ ]?5[._-]?5[-_ ]?pro/i,
    pricing: { displayName: "GPT-5.5 Pro", provider: "OpenAI", input: 30, output: 180, cacheRead: 3, cacheWrite: 30, matched: true },
  },
  {
    match: /gpt[-_ ]?5[._-]?4[-_ ]?nano/i,
    pricing: { displayName: "GPT-5.4 Nano", provider: "OpenAI", input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.1, matched: true },
  },
  {
    match: /gpt[-_ ]?5[._-]?4/i,
    pricing: { displayName: "GPT-5.4", provider: "OpenAI", input: 2.5, output: 15, cacheRead: 0.25, cacheWrite: 2.5, matched: true },
  },
  {
    match: /gpt[-_ ]?5[._-]?3[-_ ]?codex/i,
    pricing: { displayName: "GPT-5.3 Codex", provider: "OpenAI", input: 1.75, output: 14, cacheRead: 0.175, cacheWrite: 1.75, matched: true },
  },
  {
    match: /codex[-_ ]?mini/i,
    pricing: { displayName: "Codex Mini", provider: "OpenAI", input: 1.5, output: 6, cacheRead: 0.15, cacheWrite: 1.5, matched: true },
  },
  {
    match: /gpt[-_ ]?5[._-]?2[-_ ]?codex|codex/i,
    pricing: { displayName: "GPT-5 Codex", provider: "OpenAI", input: 1.75, output: 14, cacheRead: 0.175, cacheWrite: 1.75, matched: true },
  },
  {
    match: /gpt[-_ ]?5[-_ ]?mini/i,
    pricing: { displayName: "GPT-5 Mini", provider: "OpenAI", input: 0.4, output: 1.6, cacheRead: 0.04, cacheWrite: 0.4, matched: true },
  },
  {
    match: /gpt[-_ ]?5/i,
    pricing: { displayName: "GPT-5", provider: "OpenAI", input: 2.5, output: 10, cacheRead: 0.25, cacheWrite: 2.5, matched: true },
  },
  {
    match: /\bo3[-_ ]?pro\b/i,
    pricing: { displayName: "o3-pro", provider: "OpenAI", input: 20, output: 80, cacheRead: 5, cacheWrite: 20, matched: true },
  },
  {
    match: /\bo3[-_ ]?mini\b|\bo4[-_ ]?mini\b/i,
    pricing: { displayName: "OpenAI o-mini", provider: "OpenAI", input: 1.1, output: 4.4, cacheRead: 0.275, cacheWrite: 1.1, matched: true },
  },
  {
    match: /\bo3\b/i,
    pricing: { displayName: "o3", provider: "OpenAI", input: 2, output: 8, cacheRead: 0.5, cacheWrite: 2, matched: true },
  },
  {
    match: /gpt[-_ ]?4o/i,
    pricing: { displayName: "GPT-4o", provider: "OpenAI", input: 2.5, output: 10, cacheRead: 1.25, cacheWrite: 2.5, matched: true },
  },

  // Google Gemini 4 Family (2026)
  {
    match: /gemini[-_ ]?4[-_ ]?carbon/i,
    pricing: { displayName: "Gemini 4 Carbon", provider: "Google", input: 4, output: 20, cacheRead: 0.2, cacheWrite: 4, matched: true },
  },
  {
    match: /gemini[-_ ]?4[-_ ]?argon/i,
    pricing: { displayName: "Gemini 4 Argon", provider: "Google", input: 4, output: 20, cacheRead: 0.2, cacheWrite: 4, matched: true },
  },
  {
    match: /gemini[-_ ]?4[-_ ]?neon/i,
    pricing: { displayName: "Gemini 4 Neon", provider: "Google", input: 3, output: 15, cacheRead: 0.15, cacheWrite: 3, matched: true },
  },
  {
    match: /gemini[-_ ]?4[-_ ]?helium/i,
    pricing: { displayName: "Gemini 4 Helium", provider: "Google", input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2, matched: true },
  },
  {
    match: /gemini[-_ ]?4[-_ ]?hydrogen/i,
    pricing: { displayName: "Gemini 4 Hydrogen", provider: "Google", input: 1.5, output: 7.5, cacheRead: 0.075, cacheWrite: 1.5, matched: true },
  },

  // Google Gemini 3.x & 2.5
  {
    match: /gemini[-_ ]?3[._-]?8[-_ ]?flash/i,
    pricing: { displayName: "Gemini 3.8 Flash", provider: "Google", input: 0.75, output: 3.75, cacheRead: 0.075, cacheWrite: 0.75, matched: true },
  },
  {
    match: /gemini[-_ ]?3[._-]?6[-_ ]?flash/i,
    pricing: { displayName: "Gemini 3.6 Flash", provider: "Google", input: 0.75, output: 3.75, cacheRead: 0.075, cacheWrite: 0.75, matched: true },
  },
  {
    match: /gemini[-_ ]?3[._-]?5[-_ ]?flash[-_ ]?lite/i,
    pricing: { displayName: "Gemini 3.5 Flash-Lite", provider: "Google", input: 0.25, output: 1.5, cacheRead: 0.025, cacheWrite: 0.25, matched: true },
  },
  {
    match: /gemini[-_ ]?3[._-]?1[-_ ]?pro/i,
    pricing: { displayName: "Gemini 3.1 Pro", provider: "Google", input: 2, output: 12, cacheRead: 0.2, cacheWrite: 2, matched: true },
  },
  {
    match: /gemini[-_ ]?3[._-]?1[-_ ]?flash[-_ ]?lite/i,
    pricing: { displayName: "Gemini 3.1 Flash-Lite", provider: "Google", input: 0.2, output: 1, cacheRead: 0.02, cacheWrite: 0.2, matched: true },
  },
  {
    match: /gemini[-_ ]?3[-_ ]?pro/i,
    pricing: { displayName: "Gemini 3 Pro", provider: "Google", input: 2, output: 12, cacheRead: 0.2, cacheWrite: 2, matched: true },
  },
  {
    match: /gemini[-_ ]?3[-_ ]?flash/i,
    pricing: { displayName: "Gemini 3 Flash", provider: "Google", input: 0.3, output: 1.5, cacheRead: 0.03, cacheWrite: 0.3, matched: true },
  },
  {
    match: /gemini[-_ ]?2[._-]?5[-_ ]?pro/i,
    pricing: { displayName: "Gemini 2.5 Pro", provider: "Google", input: 1.25, output: 10, cacheRead: 0.31, cacheWrite: 1.25, matched: true },
  },
  {
    match: /gemini[-_ ]?2[._-]?5[-_ ]?flash[-_ ]?lite/i,
    pricing: { displayName: "Gemini 2.5 Flash-Lite", provider: "Google", input: 0.1, output: 0.4, cacheRead: 0.025, cacheWrite: 0.1, matched: true },
  },
  {
    match: /gemini[-_ ]?2[._-]?5[-_ ]?flash|gemini[-_ ]?flash/i,
    pricing: { displayName: "Gemini 2.5 Flash", provider: "Google", input: 0.3, output: 2.5, cacheRead: 0.075, cacheWrite: 0.3, matched: true },
  },
  {
    match: /gemini/i,
    pricing: { displayName: "Gemini", provider: "Google", input: 1.5, output: 7.5, cacheRead: 0.15, cacheWrite: 1.5, matched: true },
  },

  // DeepSeek / Qwen / Kimi / GLM (2026)
  {
    match: /deepseek[-_ ]?v4[-_ ]?pro/i,
    pricing: { displayName: "DeepSeek V4-Pro", provider: "DeepSeek", input: 1.32, output: 3.96, cacheRead: 0.044, cacheWrite: 1.32, matched: true },
  },
  {
    match: /deepseek[-_ ]?v4[._-]?1[-_ ]?flash|deepseek[-_ ]?v4/i,
    pricing: { displayName: "DeepSeek V4.1-Flash", provider: "DeepSeek", input: 0.3, output: 1.2, cacheRead: 0.006, cacheWrite: 0.3, matched: true },
  },
  {
    match: /deepseek/i,
    pricing: { displayName: "DeepSeek", provider: "DeepSeek", input: 0.27, output: 1.1, cacheRead: 0.07, cacheWrite: 0.27, matched: true },
  },
  {
    match: /qwen[-_ ]?4[-_ ]?max/i,
    pricing: { displayName: "Qwen4-Max", provider: "Alibaba", input: 1.5, output: 4.5, cacheRead: 0.075, cacheWrite: 1.5, matched: true },
  },
  {
    match: /qwen[-_ ]?3[._-]?8[-_ ]?max/i,
    pricing: { displayName: "Qwen3.8-Max", provider: "Alibaba", input: 2, output: 6, cacheRead: 0.25, cacheWrite: 2, matched: true },
  },
  {
    match: /qwen[-_ ]?3[._-]?8[-_ ]?flash/i,
    pricing: { displayName: "Qwen3.8-Flash", provider: "Alibaba", input: 0.15, output: 0.47, cacheRead: 0.015, cacheWrite: 0.15, matched: true },
  },
  {
    match: /qwen/i,
    pricing: { displayName: "Qwen", provider: "Alibaba", input: 0.4, output: 1.2, cacheRead: 0.1, cacheWrite: 0.4, matched: true },
  },
  {
    match: /kimi[-_ ]?k3/i,
    pricing: { displayName: "Kimi K3", provider: "Moonshot", input: 2.5, output: 12.5, cacheRead: 0.25, cacheWrite: 2.5, matched: true },
  },
  {
    match: /kimi[-_ ]?k2[._-]?[67]/i,
    pricing: { displayName: "Kimi K2.7 Code", provider: "Moonshot", input: 0.95, output: 4, cacheRead: 0.15, cacheWrite: 0.95, matched: true },
  },
  {
    match: /kimi/i,
    pricing: { displayName: "Kimi", provider: "Moonshot", input: 0.95, output: 4, cacheRead: 0.15, cacheWrite: 0.95, matched: true },
  },
  {
    match: /glm[-_ ]?5[._-]?3[-_ ]?flash/i,
    pricing: { displayName: "GLM-5.3-Flash", provider: "Zhipu", input: 0.15, output: 0.5, cacheRead: 0.03, cacheWrite: 0.15, matched: true },
  },
  {
    match: /glm[-_ ]?5/i,
    pricing: { displayName: "GLM-5.4", provider: "Zhipu", input: 1.4, output: 4.4, cacheRead: 0.26, cacheWrite: 1.4, matched: true },
  },
  {
    match: /glm/i,
    pricing: { displayName: "GLM", provider: "Zhipu", input: 0.6, output: 2.2, cacheRead: 0.15, cacheWrite: 0.6, matched: true },
  },
];

const DEFAULT_PRICING: ModelPricing = {
  displayName: "Unknown Model",
  provider: "Other",
  input: 0,
  output: 0,
  cacheRead: 0,
  cacheWrite: 0,
  matched: false,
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
    matched: false,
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
  if (!pricing.matched) {
    return { costUsd: 0, cacheSavingsUsd: 0, pricing };
  }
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
