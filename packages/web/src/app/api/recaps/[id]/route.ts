import { NextRequest, NextResponse } from "next/server";
import { RecapPatchSchema, RecapSchema, VisibilitySchema, redactHiddenFields } from "@minocorp/recap-schema";
import { logError, logInfo } from "@/lib/logger";
import { resolveRequestOrigin } from "@/lib/origin";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { StorageError, getRecapStore, verifySecret } from "@/lib/store";

const MAX_BYTES = 256 * 1024;
const MUTATE_LIMIT = 45;
const MUTATE_WINDOW_MS = 10 * 60 * 1000;

function extractBearer(req: NextRequest): string | null {
  const header = req.headers.get("authorization");
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match?.[1]?.trim() ?? null;
}

function isValidAdminRequest(req: NextRequest): boolean {
  const configured = process.env.RECAP_ADMIN_TOKEN?.trim();
  if (!configured) return false;
  const provided = req.headers.get("x-admin-token")?.trim();
  if (!provided) return false;
  return verifySecret(provided, configured, false);
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const record = await getRecapStore().getRecord(id);
    if (!record) {
      return NextResponse.json({ error: "Recap not found." }, { status: 404 });
    }

    const etag = `"${record.contentVersion}"`;
    if (req.headers.get("if-none-match") === etag) {
      return new NextResponse(null, { status: 304, headers: { ETag: etag } });
    }

    return NextResponse.json(redactHiddenFields(record.data), {
      headers: {
        ETag: etag,
        "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
      },
    });
  } catch (err) {
    logError("recap.get_failed", err);
    if (err instanceof StorageError) {
      return NextResponse.json({ error: "Storage temporarily unavailable." }, { status: 503 });
    }
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const rate = checkRateLimit("recap:mutate", getClientIp(req), MUTATE_LIMIT, MUTATE_WINDOW_MS);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many update requests." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
    );
  }

  try {
    const { id } = await context.params;
    const token = extractBearer(req);
    if (!token) {
      return NextResponse.json({ error: "Missing Authorization Bearer token." }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    // Support both structured RecapPatchSchema and legacy flat VisibilitySchema
    let patch;
    if (
      body &&
      typeof body === "object" &&
      ("showCost" in body || "showFocusAreas" in body || "showHours" in body) &&
      !("visibility" in body)
    ) {
      const vis = VisibilitySchema.safeParse(body);
      if (!vis.success) {
        return NextResponse.json({ error: "Invalid visibility payload." }, { status: 400 });
      }
      patch = { visibility: vis.data };
    } else {
      const parsed = RecapPatchSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          {
            error: "Invalid patch payload.",
            issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
          },
          { status: 400 },
        );
      }
      patch = parsed.data;
    }

    const res = await getRecapStore().patch(id, token, patch);
    if (res === "not_found") return NextResponse.json({ error: "Recap not found." }, { status: 404 });
    if (res === "unauthorized") return NextResponse.json({ error: "Invalid manage token." }, { status: 403 });

    const origin = resolveRequestOrigin(req);
    logInfo("recap.patched", { id, contentVersion: res.contentVersion });
    return NextResponse.json(
      {
        data: res.data,
        contentVersion: res.contentVersion,
        ogUrl: `${origin}/api/recaps/${id}/og.png?v=${res.contentVersion}`,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    logError("recap.patch_failed", err);
    if (err instanceof StorageError) {
      return NextResponse.json({ error: "Storage temporarily unavailable." }, { status: 503 });
    }
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const rate = checkRateLimit("recap:mutate", getClientIp(req), MUTATE_LIMIT, MUTATE_WINDOW_MS);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many update requests." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
    );
  }

  try {
    const { id } = await context.params;
    const token = extractBearer(req);
    if (!token) {
      return NextResponse.json({ error: "Missing Authorization Bearer token." }, { status: 401 });
    }

    const rawText = await req.text();
    if (Buffer.byteLength(rawText, "utf8") > MAX_BYTES) {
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

    const res = await getRecapStore().replace(id, token, parsed.data);
    if (res === "not_found") return NextResponse.json({ error: "Recap not found." }, { status: 404 });
    if (res === "unauthorized") return NextResponse.json({ error: "Invalid manage token." }, { status: 403 });

    const origin = resolveRequestOrigin(req);
    logInfo("recap.replaced", { id, contentVersion: res.contentVersion });
    return NextResponse.json(
      {
        id,
        url: `${origin}/r/${id}`,
        ogUrl: `${origin}/api/recaps/${id}/og.png?v=${res.contentVersion}`,
        contentVersion: res.contentVersion,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    logError("recap.replace_failed", err);
    if (err instanceof StorageError) {
      return NextResponse.json({ error: "Storage temporarily unavailable." }, { status: 503 });
    }
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const rate = checkRateLimit("recap:mutate", getClientIp(req), MUTATE_LIMIT, MUTATE_WINDOW_MS);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many delete requests." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
    );
  }

  try {
    const { id } = await context.params;
    const isAdmin = isValidAdminRequest(req);
    const token = extractBearer(req);
    if (!isAdmin && !token) {
      return NextResponse.json({ error: "Missing Authorization Bearer token." }, { status: 401 });
    }

    const res = await getRecapStore().remove(id, token ?? "", { isAdmin });
    if (res === "not_found") return NextResponse.json({ error: "Recap not found." }, { status: 404 });
    if (res === "unauthorized") return NextResponse.json({ error: "Invalid manage token." }, { status: 403 });

    logInfo("recap.deleted", { id, isAdmin });
    return NextResponse.json({ deleted: true, id }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    logError("recap.delete_failed", err);
    if (err instanceof StorageError) {
      return NextResponse.json({ error: "Storage temporarily unavailable." }, { status: 503 });
    }
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
