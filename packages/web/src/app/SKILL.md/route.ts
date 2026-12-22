import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { resolveRequestOrigin } from "@/lib/origin";

const CANDIDATE_PATHS = [
  path.resolve(process.cwd(), "../../skill/SKILL.md"),
  path.resolve(process.cwd(), "skill/SKILL.md"),
  "/app/skill/SKILL.md",
];

async function loadSkillTemplate(): Promise<string> {
  for (const p of CANDIDATE_PATHS) {
    try {
      return await readFile(p, "utf8");
    } catch {
      // try next candidate
    }
  }
  return "# Recap Skill\n\nRun `npx -y @minocorp/recap collect --year 2026 --out /tmp/recap` and publish to `{{RECAP_ORIGIN}}/api/recaps`.\n";
}

export async function GET(req: NextRequest) {
  const template = await loadSkillTemplate();
  const origin = resolveRequestOrigin(req);
  const content = template.replaceAll("{{RECAP_ORIGIN}}", origin);

  return new NextResponse(content, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
