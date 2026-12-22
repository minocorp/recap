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
  promptSnippet?: string;
}

export interface ParserOptions {
  year: number;
  homeDir: string;
  exportPath?: string;
}
