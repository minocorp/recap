import { ImageResponse } from "next/og";
import {
  DEMO_PROFILES,
  buildRecapViewModel,
  redactHiddenFields,
  resampleTimelineBuckets,
  type RecapData,
} from "@minocorp/recap-schema";
import { logError } from "@/lib/logger";
import { StorageError, getRecapStore } from "@/lib/store";

export const runtime = "nodejs";

const fontCache = new Map<string, ArrayBuffer>();
const MAX_FONT_CACHE = 80;

async function loadNotoSubset(text: string, weight: 600 | 700): Promise<ArrayBuffer | null> {
  const uniqueChars = [...new Set(text)].sort().join("");
  const cacheKey = `${weight}:${uniqueChars}`;
  const cached = fontCache.get(cacheKey);
  if (cached) return cached;

  try {
    const url = `https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@${weight}&text=${encodeURIComponent(uniqueChars)}`;
    // Safari 5 UA triggers TTF output from Google Fonts (Satori requires TTF/OTF/WOFF1)
    const cssRes = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8; en-us) AppleWebKit/533.21.1 (KHTML, like Gecko) Version/5.0.5 Safari/533.21.1",
      },
      signal: AbortSignal.timeout(2_500),
    });
    if (!cssRes.ok) return null;
    const css = await cssRes.text();
    const match = /src:\s*url\(([^)]+)\)\s*format\(['"](?:truetype|opentype|woff)['"]\)/.exec(css);
    const fontUrl = match?.[1]?.replace(/^['"]|['"]$/g, "");
    if (!fontUrl) return null;

    const fontRes = await fetch(fontUrl, { signal: AbortSignal.timeout(2_500) });
    if (!fontRes.ok) return null;
    const buf = await fontRes.arrayBuffer();

    if (fontCache.size >= MAX_FONT_CACHE) {
      const oldest = fontCache.keys().next().value;
      if (oldest) fontCache.delete(oldest);
    }
    fontCache.set(cacheKey, buf);
    return buf;
  } catch {
    return null;
  }
}

async function resolveRecapRecord(
  id: string,
): Promise<{ data: RecapData; version: string; isDemo: boolean } | null> {
  if (id === "demo-sparse") return { data: DEMO_PROFILES.sparse, version: "demo-1", isDemo: true };
  if (id === "demo-typical") return { data: DEMO_PROFILES.typical, version: "demo-1", isDemo: true };
  if (id === "demo-heavy") return { data: DEMO_PROFILES.heavy, version: "demo-1", isDemo: true };
  const record = await getRecapStore().getRecord(id);
  if (!record) return null;
  return { data: redactHiddenFields(record.data), version: record.contentVersion, isDemo: false };
}

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const resolved = await resolveRecapRecord(id);
    if (!resolved) {
      return new Response("Not found", { status: 404 });
    }

    const recap = resolved.data;
    const vm = buildRecapViewModel(recap, "en");
    const buckets = resampleTimelineBuckets(vm.timeline.buckets, 16);
    const maxVal = Math.max(1, ...buckets.map((b) => b.total));

    const renderedText = [
      `@${vm.handle}`,
      `RECAP ${vm.year}`,
      vm.totalTokensCompact,
      `Tokens with AI in ${vm.year}`,
      "ACTIVE DAYS API VALUE TOP MODEL PEAK HOUR STREAK",
      `${recap.activity.activeDays}d`,
      vm.apiValueFormatted,
      vm.topModelShortName,
      vm.hourSummary?.peakLabel ?? `${recap.activity.longestStreakDays}d`,
      "recap.minocorp.io",
    ].join(" ");

    const [font600, font700] = await Promise.all([
      loadNotoSubset(renderedText, 600),
      loadNotoSubset(renderedText, 700),
    ]);

    const fonts: Array<{ name: string; data: ArrayBuffer; weight: 600 | 700; style: "normal" }> = [];
    if (font600) fonts.push({ name: "NotoSansKR", data: font600, weight: 600, style: "normal" });
    if (font700) fonts.push({ name: "NotoSansKR", data: font700, weight: 700, style: "normal" });

    const reqUrl = new URL(req.url);
    const vParam = reqUrl.searchParams.get("v");
    const isImmutable = resolved.isDemo || (vParam !== null && vParam === resolved.version);
    const cacheControl = isImmutable
      ? "public, max-age=31536000, immutable"
      : "public, max-age=300, stale-while-revalidate=3600";

    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            backgroundColor: "#09090B",
            color: "#FFFFFF",
            padding: "52px 64px 44px",
            fontFamily: fonts.length > 0 ? "NotoSansKR, sans-serif" : "sans-serif",
          }}
        >
          {/* Top Row */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 22 }}>
            <span style={{ fontWeight: 600 }}>{`@${vm.handle}`}</span>
            <span style={{ color: "rgba(255,255,255,0.5)", letterSpacing: "0.08em" }}>{`RECAP ${vm.year}`}</span>
          </div>

          {/* Middle: Hero Metric + Semantic Color Timeline */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 48 }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontSize: 108, fontWeight: 700, lineHeight: 1, letterSpacing: "-0.04em" }}>
                {vm.totalTokensCompact}
              </div>
              <div style={{ display: "flex", fontSize: 22, color: "rgba(255,255,255,0.55)", marginTop: 14 }}>
                {`Tokens with AI in ${vm.year}`}
              </div>
            </div>

            {/* Resampled vertical stacked bar chart */}
            <div style={{ display: "flex", alignItems: "flex-end", gap: 7, height: 184, width: 470 }}>
              {buckets.map((b) => (
                <div
                  key={b.key}
                  style={{
                    flex: 1,
                    height: "100%",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "flex-end",
                    gap: 2,
                  }}
                >
                  {b.stacks.length === 0 ? (
                    <div
                      style={{
                        width: "100%",
                        height: 4,
                        backgroundColor: "rgba(255,255,255,0.1)",
                        borderRadius: 2,
                      }}
                    />
                  ) : (
                    [...b.stacks].reverse().map((s) => (
                      <div
                        key={s.name}
                        style={{
                          width: "100%",
                          height: Math.max(4, Math.round((s.value / maxVal) * 168)),
                          backgroundColor: s.color,
                          borderRadius: 3,
                        }}
                      />
                    ))
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Bottom Stats + Brand Mark */}
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                borderTop: "1px solid rgba(255,255,255,0.14)",
                paddingTop: 24,
              }}
            >
              <div style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontSize: 15, color: "rgba(255,255,255,0.45)" }}>ACTIVE DAYS</span>
                <span style={{ fontSize: 28, fontWeight: 600, marginTop: 4 }}>{`${recap.activity.activeDays}d`}</span>
              </div>

              {vm.showCost && (
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontSize: 15, color: "rgba(255,255,255,0.45)" }}>API VALUE</span>
                  <span style={{ fontSize: 28, fontWeight: 600, marginTop: 4 }}>{vm.apiValueFormatted}</span>
                </div>
              )}

              <div style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontSize: 15, color: "rgba(255,255,255,0.45)" }}>TOP MODEL</span>
                <span style={{ fontSize: 28, fontWeight: 600, marginTop: 4 }}>{vm.topModelShortName}</span>
              </div>

              <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
                <span style={{ fontSize: 15, color: "rgba(255,255,255,0.45)" }}>
                  {vm.showHours ? "PEAK HOUR" : "STREAK"}
                </span>
                <span style={{ fontSize: 28, fontWeight: 600, marginTop: 4 }}>
                  {vm.showHours ? vm.hourSummary!.peakLabel : `${recap.activity.longestStreakDays}d`}
                </span>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", fontSize: 14, color: "rgba(255,255,255,0.32)" }}>
              recap.minocorp.io
            </div>
          </div>
        </div>
      ),
      {
        width: 1200,
        height: 630,
        fonts: fonts.length > 0 ? fonts : undefined,
        headers: {
          "Cache-Control": cacheControl,
        },
      },
    );
  } catch (err) {
    logError("recap.og_failed", err);
    if (err instanceof StorageError) {
      return new Response("Storage unavailable", { status: 503 });
    }
    return new Response("Failed to generate OG image", { status: 500 });
  }
}
