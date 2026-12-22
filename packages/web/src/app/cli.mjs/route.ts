import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

const CANDIDATE_PATHS = [
  path.resolve(process.cwd(), "../../packages/cli/dist-standalone/cli.js"),
  path.resolve(process.cwd(), "../cli/dist-standalone/cli.js"),
  "/app/cli/cli.mjs",
];

async function loadCliBundle(): Promise<string | null> {
  for (const p of CANDIDATE_PATHS) {
    try {
      return await readFile(p, "utf8");
    } catch {
      // try next candidate
    }
  }
  return null;
}

export async function GET() {
  const code = await loadCliBundle();
  if (!code) {
    return new NextResponse("CLI bundle not found", { status: 404 });
  }
  return new NextResponse(code, {
    status: 200,
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
