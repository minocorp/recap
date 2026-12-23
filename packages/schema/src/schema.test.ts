import { describe, expect, it } from "vitest";
import {
  RecapSchema,
  RecapPatchSchema,
  DEMO_PROFILES,
  buildTimelineView,
  buildRecapViewModel,
  resampleTimelineBuckets,
  rollupAgents,
  formatCompactNumber,
  computeHourSummary,
  computeCacheHitPct,
  computeScaleMetaphor,
  sanitizeHandle,
  redactHiddenFields,
} from "./index.js";

describe("@minocorp/recap-schema", () => {
  it("validates all built-in demo profiles", () => {
    for (const key of ["sparse", "typical", "heavy"] as const) {
      const parsed = RecapSchema.safeParse(DEMO_PROFILES[key]);
      expect(parsed.success).toBe(true);
    }
  });

  it("validates handles safely and allows Korean + ASCII handles while rejecting unsafe chars", () => {
    expect(sanitizeHandle("@mino dev/2026")).toBe("mino_dev_2026");
    expect(sanitizeHandle("  ")).toBe("me");

    const okKo = RecapSchema.safeParse({
      ...DEMO_PROFILES.sparse,
      profile: { handle: "@미노_2026" },
    });
    expect(okKo.success).toBe(true);
    if (okKo.success) expect(okKo.data.profile.handle).toBe("미노_2026");

    const bad = RecapSchema.safeParse({
      ...DEMO_PROFILES.sparse,
      profile: { handle: "../etc/passwd" },
    });
    expect(bad.success).toBe(false);

    const patch = RecapPatchSchema.safeParse({
      visibility: { showCost: false, showFocusAreas: true, showHours: true },
      profile: { handle: "@mino" },
    });
    expect(patch.success).toBe(true);
  });

  it("computes accurate novel scale metaphor (~135,000 tokens per novel)", () => {
    // 1.35M tokens ≈ 10 novels (NOT 1 novel)
    expect(computeScaleMetaphor(1_350_000, "en")).toContain("10 novels");
    expect(computeScaleMetaphor(1_350_000, "ko")).toContain("10권");
    expect(computeScaleMetaphor(50_000, "en")).toContain("short story");
    expect(computeScaleMetaphor(0, "ko")).toContain("없습니다");
  });

  it("auto-zooms sparse profiles to daily timeline and resamples cleanly without losing recent days", () => {
    const sparseTl = buildTimelineView(DEMO_PROFILES.sparse, "ko");
    expect(sparseTl.mode).toBe("daily");
    expect(sparseTl.buckets.length).toBeGreaterThanOrEqual(14);
    expect(sparseTl.buckets.length).toBeLessThanOrEqual(35);

    const resampled = resampleTimelineBuckets(sparseTl.buckets, 12);
    expect(resampled.length).toBe(12);
    const origTotal = sparseTl.buckets.reduce((acc, b) => acc + b.total, 0);
    const resampledTotal = resampled.reduce((acc, b) => acc + b.total, 0);
    expect(resampledTotal).toBe(origTotal);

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

  it("builds unified ViewModel with visibility overrides and methodology note", () => {
    const vm = buildRecapViewModel(DEMO_PROFILES.typical, "en", { showCost: false });
    expect(vm.showCost).toBe(false);
    expect(vm.topModelShortName).toBe("Opus 5.6");
    expect(vm.methodologyNote).toContain("Incl. prompt cache");
    expect(vm.methodologyNote).not.toContain("List API");
    expect(vm.observation).toContain("Relied mostly on Claude");
  });

  it("computes peak hour and cache hit percentage accurately", () => {
    const hr = computeHourSummary(DEMO_PROFILES.typical.activity.byHour);
    expect(hr?.peakLabel).toBe("02:00");
    expect(hr?.quadrants.length).toBe(4);

    const cachePct = computeCacheHitPct(DEMO_PROFILES.typical.tokens);
    expect(cachePct).toBeGreaterThan(80);
  });
});

describe("redactHiddenFields", () => {
  it("removes what the owner hid and leaves the original alone", () => {
    const recap = structuredClone(DEMO_PROFILES.typical);
    recap.visibility = { showCost: false, showFocusAreas: false, showHours: false };
    const seen = redactHiddenFields(recap);
    expect(JSON.stringify(seen)).not.toMatch(/"(costUsd|estimatedApiCostUsd|cacheSavingsUsd|focusAreas|byHour)"/);
    expect(recap.tokens.estimatedApiCostUsd).toBeDefined();
    expect(redactHiddenFields(DEMO_PROFILES.typical)).toEqual(DEMO_PROFILES.typical);
  });
});
