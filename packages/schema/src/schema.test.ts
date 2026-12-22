import { describe, expect, it } from "vitest";
import {
  RecapSchema,
  DEMO_PROFILES,
  buildTimelineView,
  rollupAgents,
  formatCompactNumber,
  computeHourSummary,
  computeCacheHitPct,
} from "./index.js";

describe("@minocorp/recap-schema", () => {
  it("validates all built-in demo profiles", () => {
    for (const key of ["sparse", "typical", "heavy"] as const) {
      const parsed = RecapSchema.safeParse(DEMO_PROFILES[key]);
      expect(parsed.success).toBe(true);
    }
  });

  it("auto-zooms sparse profiles to daily timeline and keeps typical as 12-month", () => {
    const sparseTl = buildTimelineView(DEMO_PROFILES.sparse, "ko");
    expect(sparseTl.mode).toBe("daily");
    expect(sparseTl.buckets.length).toBeGreaterThanOrEqual(14);
    expect(sparseTl.buckets.length).toBeLessThanOrEqual(35);

    const typicalTl = buildTimelineView(DEMO_PROFILES.typical, "ko");
    expect(typicalTl.mode).toBe("monthly");
    expect(typicalTl.buckets.length).toBe(12);
  });

  it("rolls up heavy agent lists to Top 3 + Other N", () => {
    const rolled = rollupAgents(DEMO_PROFILES.heavy.breakdown.agents, 3, "en");
    expect(rolled.length).toBe(4);
    expect(rolled[3]?.isOther).toBe(true);
    expect(rolled[3]?.name).toContain("Other 5");
  });

  it("formats compact numbers cleanly across K/M/B scales", () => {
    expect(formatCompactNumber(920_000)).toBe("920K");
    expect(formatCompactNumber(4_800_000)).toBe("4.8M");
    expect(formatCompactNumber(380_420_000)).toBe("380.4M");
    expect(formatCompactNumber(2_410_000_000)).toBe("2.41B");
  });

  it("computes peak hour and cache hit percentage accurately", () => {
    const hr = computeHourSummary(DEMO_PROFILES.typical.activity.byHour);
    expect(hr?.peakLabel).toBe("02:00");
    expect(hr?.quadrants.length).toBe(4);

    const cachePct = computeCacheHitPct(DEMO_PROFILES.typical.tokens);
    expect(cachePct).toBeGreaterThan(80);
  });
});
