export interface NormalizedEvent {
  timestamp: Date;
  agent: string;
  model: string;
  provider?: string;
  sessionId: string;
  projectHint?: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  isUserPrompt?: boolean;
  /** What the person typed. It stays on this computer. */
  text?: string;
  /** True when token counts are approximated from text length instead of exact API usage logs */
  isEstimated?: boolean;
}

export interface ParserOptions {
  year: number;
  homeDir: string;
  exportPath?: string;
}
