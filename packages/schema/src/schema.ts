import { z } from "zod";

export const HANDLE_REGEX = /^[\p{L}\p{N}._-]{1,32}$/u;

export function sanitizeHandle(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^@+/, "")
    .replace(/[^\p{L}\p{N}._-]+/gu, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 32);
  return cleaned || "me";
}

export const AgentBreakdownItemSchema = z.object({
  name: z.string().min(1).max(80),
  tokens: z.number().nonnegative(),
  sessions: z.number().int().nonnegative().default(0),
  share: z.number().min(0).max(100),
});

export const ModelBreakdownItemSchema = z.object({
  name: z.string().min(1).max(120),
  provider: z.string().max(60).optional(),
  tokens: z.number().nonnegative(),
  costUsd: z.number().nonnegative().optional(),
  share: z.number().min(0).max(100),
});

export const FocusAreaItemSchema = z.object({
  label: z.string().trim().min(1).max(80),
  labelEn: z.string().trim().max(80).optional(),
  share: z.number().min(0).max(100),
  sessions: z.number().int().nonnegative().optional(),
});

export const MonthlyActivitySchema = z.object({
  month: z.number().int().min(1).max(12),
  tokens: z.number().nonnegative(),
  sessions: z.number().int().nonnegative().default(0),
  byAgent: z.record(z.string(), z.number().nonnegative()).default({}),
});

export const DailyActivitySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  tokens: z.number().nonnegative(),
  sessions: z.number().int().nonnegative().default(0),
  byAgent: z.record(z.string(), z.number().nonnegative()).default({}),
});

export const PeakDaySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  tokens: z.number().nonnegative(),
  sessions: z.number().int().nonnegative().default(0),
});

export const VisibilitySchema = z.object({
  showCost: z.boolean().default(true),
  showFocusAreas: z.boolean().default(true),
  showHours: z.boolean().default(true),
});

export const NarrativeSchema = z.object({
  observation: z.string().trim().min(1).max(500),
  observationEn: z.string().trim().max(500).optional(),
  highlights: z.array(z.string().trim().min(1).max(180)).max(3).optional(),
});

export const GitStatsSchema = z.object({
  commits: z.number().int().nonnegative(),
  repos: z.number().int().nonnegative().default(0),
});

export const DataQualitySchema = z.object({
  exactSources: z.array(z.string().min(1).max(60)).max(30).default([]),
  estimatedSources: z.array(z.string().min(1).max(60)).max(30).default([]),
  unpricedModels: z.array(z.string().min(1).max(120)).max(30).default([]),
  mergedMachines: z.number().int().min(1).max(20).optional(),
});

export const ProfileSchema = z.object({
  handle: z
    .string()
    .trim()
    .transform((v) => v.replace(/^@+/, ""))
    .refine((v) => HANDLE_REGEX.test(v), {
      message: "Handle must be 1-32 letters, numbers, '.', '_', or '-'.",
    }),
  displayName: z.string().trim().max(60).optional(),
});

export const RecapSchema = z.object({
  schemaVersion: z.literal("1.0"),
  year: z.number().int().min(2020).max(2100),
  locale: z.enum(["ko", "en"]).default("ko"),
  generatedAt: z.string().optional(),
  profile: ProfileSchema,
  visibility: VisibilitySchema.default({
    showCost: true,
    showFocusAreas: true,
    showHours: true,
  }),
  sources: z.array(z.string().min(1).max(60)).max(30).default([]),
  dataQuality: DataQualitySchema.optional(),
  tokens: z.object({
    input: z.number().nonnegative().default(0),
    output: z.number().nonnegative().default(0),
    cacheRead: z.number().nonnegative().default(0),
    cacheWrite: z.number().nonnegative().default(0),
    total: z.number().nonnegative(),
    estimatedApiCostUsd: z.number().nonnegative().optional(),
    cacheSavingsUsd: z.number().nonnegative().optional(),
  }),
  activity: z.object({
    firstActiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    lastActiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    activeDays: z.number().int().nonnegative().max(366),
    totalSessions: z.number().int().nonnegative().default(0),
    totalPrompts: z.number().int().nonnegative().default(0),
    longestStreakDays: z.number().int().nonnegative().max(366).default(0),
    peakDay: PeakDaySchema.optional(),
    byMonth: z.array(MonthlyActivitySchema).max(12).default([]),
    byDay: z.array(DailyActivitySchema).max(366).default([]),
    byHour: z.array(z.number().nonnegative()).length(24).optional(),
    byWeekday: z.array(z.number().nonnegative()).length(7).optional(),
  }),
  breakdown: z.object({
    agents: z.array(AgentBreakdownItemSchema).max(30).default([]),
    models: z.array(ModelBreakdownItemSchema).max(50).default([]),
    focusAreas: z.array(FocusAreaItemSchema).max(12).optional(),
    git: GitStatsSchema.optional(),
  }),
  narrative: NarrativeSchema.optional(),
});

export const RecapPatchSchema = z.object({
  visibility: VisibilitySchema.optional(),
  profile: ProfileSchema.optional(),
  narrative: NarrativeSchema.nullable().optional(),
  focusAreas: z.array(FocusAreaItemSchema).max(12).optional(),
});

export type RecapData = z.infer<typeof RecapSchema>;
export type RecapVisibility = z.infer<typeof VisibilitySchema>;
export type RecapPatch = z.infer<typeof RecapPatchSchema>;
export type DataQuality = z.infer<typeof DataQualitySchema>;
export type AgentBreakdownItem = z.infer<typeof AgentBreakdownItemSchema>;
export type ModelBreakdownItem = z.infer<typeof ModelBreakdownItemSchema>;
export type FocusAreaItem = z.infer<typeof FocusAreaItemSchema>;
export type DailyActivity = z.infer<typeof DailyActivitySchema>;
export type MonthlyActivity = z.infer<typeof MonthlyActivitySchema>;
