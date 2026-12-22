import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";

const CANDIDATE_PATHS = [
  path.resolve(process.cwd(), "../../packages/cli/dist-standalone/cli.js"),
  path.resolve(process.cwd(), "../cli/dist-standalone/cli.js"),
  "/app/cli/cli.mjs",
];

let cachedBundle: { code: string; etag: string } | null = null;

async function loadCliBundle(): Promise<{ code: string; etag: string } | null> {
  if (cachedBundle !== null) return cachedBundle;
  for (const p of CANDIDATE_PATHS) {
    try {
      const code = await readFile(p, "utf8");
      const etag = `"${createHash("sha256").update(code).digest("hex").slice(0, 16)}"`;
      const result = { code, etag };
      if (process.env.NODE_ENV === "production") {
        cachedBundle = result;
      }
      return result;
    } catch {
      // try next candidate
    }
  }
  return null;
}

export async function GET(req: NextRequest) {
  const bundle = await loadCliBundle();
  if (!bundle) {
    return new NextResponse("CLI bundle not found", { status: 404 });
  }

  if (req.headers.get("if-none-match") === bundle.etag) {
    return new NextResponse(null, { status: 304, headers: { ETag: bundle.etag } });
  }

  return new NextResponse(bundle.code, {
    status: 200,
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
      ETag: bundle.etag,
      "X-Recap-CLI-Version": "0.2.0",
    },
  });
}
