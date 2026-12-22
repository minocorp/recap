import { ImageResponse } from "next/og";
import {
  DEMO_PROFILES,
  buildTimelineView,
  computeHourSummary,
  formatCompactNumber,
  formatUsd,
  type RecapData,
} from "@minocorp/recap-schema";
import { getRecapStore } from "@/lib/store";

export const runtime = "nodejs";

async function resolveRecap(id: string): Promise<RecapData | null> {
  if (id === "demo-sparse") return DEMO_PROFILES.sparse;
  if (id === "demo-typical") return DEMO_PROFILES.typical;
  if (id === "demo-heavy") return DEMO_PROFILES.heavy;
  return getRecapStore().get(id);
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const recap = await resolveRecap(id);

  if (!recap) {
    return new Response("Not found", { status: 404 });
  }

  const timeline = buildTimelineView(recap, "en");
  const maxVal = Math.max(1, ...timeline.buckets.map((b) => b.total));
  const hourSummary = computeHourSummary(recap.activity.byHour);
  const topModel = recap.breakdown.models[0]?.name ?? "AI";
  const showCost = recap.visibility.showCost && recap.tokens.estimatedApiCostUsd !== undefined;
  const showHours = recap.visibility.showHours && hourSummary !== null;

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
          padding: "56px 64px",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top Row */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 22 }}>
          <span style={{ fontWeight: 600 }}>{`@${recap.profile.handle}`}</span>
          <span style={{ color: "rgba(255,255,255,0.5)", letterSpacing: "0.08em" }}>{`RECAP ${recap.year}`}</span>
        </div>

        {/* Middle: Hero Metric + Semantic Color Timeline */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 48 }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 108, fontWeight: 700, lineHeight: 1, letterSpacing: "-0.04em" }}>
              {formatCompactNumber(recap.tokens.total)}
            </div>
            <div style={{ display: "flex", fontSize: 22, color: "rgba(255,255,255,0.55)", marginTop: 14 }}>
              {`Tokens with AI in ${recap.year}`}
            </div>
          </div>

          {/* Crisp vertical stacked bar chart */}
          <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 180, width: 460 }}>
            {timeline.buckets.slice(0, 14).map((b) => (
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
                  <div style={{ width: "100%", height: 4, backgroundColor: "rgba(255,255,255,0.1)", borderRadius: 2 }} />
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

        {/* Bottom 4-column aligned stats (ZERO middle dots) */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255,255,255,0.14)",
            paddingTop: 26,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 16, color: "rgba(255,255,255,0.45)" }}>ACTIVE DAYS</span>
            <span style={{ fontSize: 28, fontWeight: 600, marginTop: 4 }}>{`${recap.activity.activeDays}d`}</span>
          </div>

          {showCost && (
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: 16, color: "rgba(255,255,255,0.45)" }}>API VALUE</span>
              <span style={{ fontSize: 28, fontWeight: 600, marginTop: 4 }}>
                {formatUsd(recap.tokens.estimatedApiCostUsd)}
              </span>
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 16, color: "rgba(255,255,255,0.45)" }}>TOP MODEL</span>
            <span style={{ fontSize: 28, fontWeight: 600, marginTop: 4 }}>{topModel}</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <span style={{ fontSize: 16, color: "rgba(255,255,255,0.45)" }}>
              {showHours ? "PEAK HOUR" : "STREAK"}
            </span>
            <span style={{ fontSize: 28, fontWeight: 600, marginTop: 4 }}>
              {showHours ? hourSummary!.peakLabel : `${recap.activity.longestStreakDays}d`}
            </span>
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    },
  );
}
