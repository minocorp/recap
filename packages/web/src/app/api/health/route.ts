import { NextRequest, NextResponse } from "next/server";
import { logError } from "@/lib/logger";
import { getRecapStore } from "@/lib/store";

let lastReadyCheck = 0;
let lastReadyOk = false;
const READY_CACHE_MS = 10_000;

export async function GET(req: NextRequest) {
  const probe = req.nextUrl.searchParams.get("probe");
  if (probe === "live") {
    return NextResponse.json({ ok: true, probe: "live" }, { headers: { "Cache-Control": "no-store" } });
  }

  const now = Date.now();
  if (now - lastReadyCheck < READY_CACHE_MS && lastReadyOk) {
    return NextResponse.json({ ok: true, probe: "ready", cached: true }, { headers: { "Cache-Control": "no-store" } });
  }

  try {
    await getRecapStore().ping();
    lastReadyCheck = now;
    lastReadyOk = true;
    return NextResponse.json({ ok: true, probe: "ready" }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    lastReadyCheck = now;
    lastReadyOk = false;
    logError("health.readiness_failed", err);
    return NextResponse.json(
      { ok: false, probe: "ready", error: "Storage check failed" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
