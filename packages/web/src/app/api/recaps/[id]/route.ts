import { NextRequest, NextResponse } from "next/server";
import { VisibilitySchema } from "@minocorp/recap-schema";
import { getRecapStore } from "@/lib/store";

function extractBearer(req: NextRequest): string | null {
  const header = req.headers.get("authorization");
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match?.[1]?.trim() ?? null;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const data = await getRecapStore().get(id);
  if (!data) {
    return NextResponse.json({ error: "Recap not found." }, { status: 404 });
  }
  return NextResponse.json(data);
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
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

  const parsed = VisibilitySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid visibility payload." }, { status: 400 });
  }

  const res = await getRecapStore().updateVisibility(id, token, parsed.data);
  if (res === "not_found") return NextResponse.json({ error: "Recap not found." }, { status: 404 });
  if (res === "unauthorized") return NextResponse.json({ error: "Invalid manage token." }, { status: 403 });
  return NextResponse.json(res);
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const token = extractBearer(req);
  if (!token) {
    return NextResponse.json({ error: "Missing Authorization Bearer token." }, { status: 401 });
  }

  const res = await getRecapStore().remove(id, token);
  if (res === "not_found") return NextResponse.json({ error: "Recap not found." }, { status: 404 });
  if (res === "unauthorized") return NextResponse.json({ error: "Invalid manage token." }, { status: 403 });
  return NextResponse.json({ deleted: true, id });
}
