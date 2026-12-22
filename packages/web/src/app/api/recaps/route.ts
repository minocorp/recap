import { NextRequest, NextResponse } from "next/server";
import { RecapSchema } from "@minocorp/recap-schema";
import { getRecapStore } from "@/lib/store";
import { resolveRequestOrigin } from "@/lib/origin";

const MAX_BYTES = 256 * 1024;

export async function POST(req: NextRequest) {
  try {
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

    const store = getRecapStore();
    const { id, manageToken } = await store.create(parsed.data);

    const origin = resolveRequestOrigin(req);
    return NextResponse.json(
      {
        id,
        url: `${origin}/r/${id}`,
        ogUrl: `${origin}/api/recaps/${id}/og.png`,
        manageToken,
      },
      { status: 201 },
    );
  } catch (err) {
    console.error("POST /api/recaps failed:", err);
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
