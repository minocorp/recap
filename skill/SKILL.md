---
name: recap
description: Compile the user's local AI coding agent usage for the year into a shareable Recap report and Instagram Story cards.
---

# Recap — Local AI Year-in-Review Skill

Build the user's annual AI usage Recap in **3 clean steps**. Never upload raw chat transcripts, source code, secrets, or private repository names.

## Step 1: Collect Exact Metrics Locally

Download and run the self-contained zero-dependency collector once to parse local AI agent logs (Claude Code, Codex CLI, Antigravity, Gemini CLI, OpenCode, and optional ChatGPT/Claude exports) into deterministic numbers and a small redacted digest:

```bash
curl -fsSL {{RECAP_ORIGIN}}/cli.mjs -o /tmp/recap-cli.mjs
node /tmp/recap-cli.mjs collect --year 2026 --out /tmp/recap
```

- If the user wants to include a ChatGPT or Claude.ai export (`conversations.json`), pass `--export <path>`.
- **Do NOT manually scan or read raw `.jsonl` transcript files.** The collector already handles deduplication, caching math, and redaction.

This creates two files:
1. `/tmp/recap/recap-draft.json` — exact quantitative stats matching Recap Schema `1.0`
2. `/tmp/recap/digest.md` — a 5–12 KB redacted summary of agents, models, project hints, and sampled prompts

## Step 2: Add Grounded Summary & Confirm Privacy

Read `/tmp/recap/digest.md` and write `/tmp/recap/recap.json` by copying `/tmp/recap/recap-draft.json` and adding:

1. **`breakdown.focusAreas`** (optional, 1–4 items, shares summing to ~100):
   - Abstract private repository names into clean, share-safe work domains (e.g., `"Cloud infrastructure & Kubernetes"`, `"Web product & UI"`, `"CLI tooling"`). Never include internal company or confidential repo names unless the user explicitly asks to keep them.
2. **`narrative.observation`** (1–2 sentences matching the user's language, plus optional `narrative.observationEn`):
   - Write a concise, grounded, factual observation of *how* they worked (e.g., agent shifts across the year, session rhythm, peak season).
   - **Avoid** generic flattery, emojis, or overly dramatic titles.

**Before uploading, ask the user once to confirm:**
- Display handle (`profile.handle`)
- Visibility toggles (`visibility.showCost`, `visibility.showFocusAreas`, `visibility.showHours`)
- Whether to upload to `{{RECAP_ORIGIN}}` for a short share link (or keep it local-only to open directly at `{{RECAP_ORIGIN}}`)

## Step 3: Validate and Publish

Once approved, validate and publish:

```bash
node /tmp/recap-cli.mjs validate /tmp/recap/recap.json
node /tmp/recap-cli.mjs publish /tmp/recap/recap.json --endpoint {{RECAP_ORIGIN}}
```

Return the resulting **share URL** (`url`) and **delete token** (`manageToken`) to the user, along with a brief 3-line summary of their totals. Remind them they can export 1080×1920 Instagram Story posters, transparent stickers, and photo overlays directly on the page.
