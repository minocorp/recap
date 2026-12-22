import { NextRequest, NextResponse } from "next/server";
import { RecapSchema } from "@minocorp/recap-schema";
import { logError, logInfo } from "@/lib/logger";
import { resolveRequestOrigin } from "@/lib/origin";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { StorageError, getRecapStore } from "@/lib/store";

const MAX_BYTES = 256 * 1024;
const CREATE_LIMIT = 20;
const CREATE_WINDOW_MS = 10 * 60 * 1000;

async function readTextWithLimit(req: NextRequest, maxBytes: number): Promise<string | null> {
  const cl = Number(req.headers.get("content-length"));
  if (Number.isFinite(cl) && cl > maxBytes) return null;
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rate = checkRateLimit("recap:create", ip, CREATE_LIMIT, CREATE_WINDOW_MS);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many publish requests. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
    );
  }

  try {
    const rawText = await readTextWithLimit(req, MAX_BYTES);
    if (rawText === null) {
      return NextResponse.json({ error: "Payload exceeds 256KB limit." }, { status: 413 });
    }

    let json: unknown;
    try {
      json = JSON.parse(rawText);
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const parsed = RecapSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Schema validation failed.",
          issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
        },
        { status: 400 },
      );
    }

    const store = getRecapStore();
    const { id, manageToken, contentVersion } = await store.create(parsed.data);

    const origin = resolveRequestOrigin(req);
    logInfo("recap.created", {
      id,
      year: parsed.data.year,
      sourcesCount: parsed.data.sources.length,
    });

    return NextResponse.json(
      {
        id,
        url: `${origin}/r/${id}`,
        manageUrl: `${origin}/r/${id}#manage=${manageToken}`,
        ogUrl: `${origin}/api/recaps/${id}/og.png?v=${contentVersion}`,
        manageToken,
        contentVersion,
      },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    logError("recap.create_failed", err);
    if (err instanceof StorageError) {
      return NextResponse.json({ error: "Storage temporarily unavailable." }, { status: 503 });
    }
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
