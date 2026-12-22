---
name: recap
description: Compile the user's local AI coding agent usage for the year into a shareable Recap report and Instagram Story cards.
---

# Recap — Local AI Year-in-Review Skill

Build the user's annual AI usage Recap in **3 clean steps**. Never upload raw chat transcripts, source code, secrets, or private repository names.

## Step 1: Collect Exact Metrics Locally

Run the local collector once to parse local AI agent logs (Claude Code, Codex CLI, Antigravity, Gemini CLI, OpenCode, and optional ChatGPT/Claude exports) into deterministic numbers and a small redacted digest:

```bash
npx -y @minocorp/recap collect --year 2026 --out /tmp/recap
```

- If the user also wants to include a ChatGPT or Claude.ai export (`conversations.json`), pass `--export <path>`.
- If the user runs this inside the `recap` repo itself, you may run `pnpm --filter @minocorp/recap exec tsx src/cli.ts collect --year 2026 --out /tmp/recap`.
- **Do NOT manually scan or read raw `.jsonl` transcript files.** The collector already handles deduplication, caching math, and redaction.

This creates two files:
1. `/tmp/recap/recap-draft.json` — exact quantitative stats matching Recap Schema `1.0`
2. `/tmp/recap/digest.md` — a 5–12 KB redacted summary of agents, models, project hints, and sampled prompts

## Step 2: Add Grounded Summary & Confirm Privacy

Read `/tmp/recap/digest.md` and produce `/tmp/recap/recap.json` by copying `/tmp/recap/recap-draft.json` and adding:

1. **`breakdown.focusAreas`** (optional, 1–4 items, shares summing to ~100):
   - Abstract private repository names into clean, share-safe work domains (e.g., `"Cloud infrastructure & Kubernetes"`, `"Web product & UI"`, `"CLI tooling"`). Never include internal company or confidential repo names unless the user explicitly asks to keep them.
2. **`narrative.observation`** (1–2 sentences, matching the user's language, plus optional `narrative.observationEn`):
   - Write a concise, grounded, factual observation of *how* they worked (e.g., agent shifts across the year, session rhythm, peak season).
   - **Avoid** generic flattery, emojis, or overly dramatic titles.

**Before uploading, ask the user once to confirm:**
- Display handle (`profile.handle`)
- Visibility toggles (`visibility.showCost`, `visibility.showFocusAreas`, `visibility.showHours`)
- Whether to upload to `{{RECAP_ORIGIN}}` for a short share link (or keep it local-only to open at `{{RECAP_ORIGIN}}/preview`)

## Step 3: Validate and Publish

Once approved, validate and publish:

```bash
npx -y @minocorp/recap validate /tmp/recap/recap.json
npx -y @minocorp/recap publish /tmp/recap/recap.json --endpoint {{RECAP_ORIGIN}}
```

Or upload directly via `curl`:

```bash
curl -sS -X POST {{RECAP_ORIGIN}}/api/recaps \
  -H "Content-Type: application/json" \
  -d @/tmp/recap/recap.json
```

Return the resulting **share URL** (`url`) and **delete token** (`manageToken`) to the user, along with a brief 3-line summary of their totals. Remind them they can export 1080×1920 Instagram Story posters, transparent stickers, and photo overlays directly on the page.
