import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { resolveRequestOrigin } from "@/lib/origin";

const CANDIDATE_PATHS = [
  path.resolve(process.cwd(), "../../skill/SKILL.md"),
  path.resolve(process.cwd(), "skill/SKILL.md"),
  "/app/skill/SKILL.md",
];

let cachedTemplate: string | null = null;

async function loadSkillTemplate(): Promise<string> {
  if (cachedTemplate !== null) return cachedTemplate;
  for (const p of CANDIDATE_PATHS) {
    try {
      const text = await readFile(p, "utf8");
      if (process.env.NODE_ENV === "production") {
        cachedTemplate = text;
      }
      return text;
    } catch {
      // try next candidate
    }
  }
  return "# Recap Skill\n\nDownload `{{RECAP_ORIGIN}}/cli.mjs` and run `node cli.mjs collect --year {{RECAP_YEAR}}`.\n";
}

export async function GET(req: NextRequest) {
  const template = await loadSkillTemplate();
  const origin = resolveRequestOrigin(req);
  const year = String(new Date().getFullYear());
  const content = template.replaceAll("{{RECAP_ORIGIN}}", origin).replaceAll("{{RECAP_YEAR}}", year);
  const etag = `"${createHash("sha256").update(content).digest("hex").slice(0, 12)}"`;

  if (req.headers.get("if-none-match") === etag) {
    return new NextResponse(null, { status: 304, headers: { ETag: etag } });
  }

  return new NextResponse(content, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
      ETag: etag,
    },
  });
}
