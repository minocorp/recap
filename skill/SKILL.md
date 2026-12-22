---
name: recap
description: Compile the user's local AI coding agent usage for the year into a shareable Recap report and Instagram Story cards.
---

# Recap — Local AI Year-in-Review Skill

Build the user's annual AI usage Recap in **3 clean steps**. Never upload raw chat transcripts, source code, secrets, or private repository names.

## Step 1: Collect Exact Metrics Locally

Download and run the self-contained zero-dependency collector once to parse local AI agent logs (Claude Code, Codex CLI, Cursor, Antigravity, Gemini CLI, OpenCode, and optional ChatGPT/Claude exports) into deterministic numbers and a small redacted digest:

```bash
RECAP_DIR=$(mktemp -d "${TMPDIR:-/tmp}/recap.XXXXXX")
curl -fsSL {{RECAP_ORIGIN}}/cli.mjs -o "$RECAP_DIR/cli.mjs"
node "$RECAP_DIR/cli.mjs" collect --year {{RECAP_YEAR}} --out "$RECAP_DIR"
```

- If the user wants to include a ChatGPT or Claude.ai export (`conversations.json`), pass `--export <path>`.
- If the user collected drafts on multiple machines, merge them with `node "$RECAP_DIR/cli.mjs" merge <file1> <file2> --out "$RECAP_DIR/recap-draft.json"`.
- **Do NOT manually scan or read raw `.jsonl` transcript files.** The collector already handles deduplication, caching math, and redaction.

This creates two files:
1. `"$RECAP_DIR/recap-draft.json"` — exact quantitative stats matching Recap Schema `1.0`
2. `"$RECAP_DIR/digest.md"` — a small redacted summary of agents, models, project hints, and stratified prompt samples

## Step 2: Add Grounded Summary & Confirm Privacy

Read `"$RECAP_DIR/digest.md"` and write `"$RECAP_DIR/recap.json"` by copying `"$RECAP_DIR/recap-draft.json"` and adding:

1. **`breakdown.focusAreas`** (optional, 1–4 items, shares summing to ~100):
   - Abstract private repository names into clean, share-safe work domains (e.g., `"클라우드 인프라 & 쿠버네티스"`, `"웹 프로덕트 & UI"`, with optional `labelEn`). Never include internal company or confidential repo names unless the user explicitly asks to keep them.
2. **`narrative.observation`** (1–2 sentences matching the user's language, plus optional `narrative.observationEn`):
   - Write a concise, grounded, factual observation of *how* they worked (e.g., agent shifts across the year, session rhythm, peak season).
   - **Avoid** generic flattery, emojis, or overly dramatic titles.

**Before uploading, ask the user once to confirm:**
- Display handle (`profile.handle`)
- Visibility toggles (`visibility.showCost`, `visibility.showFocusAreas`, `visibility.showHours`)
- Whether to publish to `{{RECAP_ORIGIN}}` for a short share link (or keep `"$RECAP_DIR/recap.json"` local-only to open directly at `{{RECAP_ORIGIN}}`)

## Step 3: Validate and Publish

Once approved, validate and publish:

```bash
node "$RECAP_DIR/cli.mjs" validate "$RECAP_DIR/recap.json"
node "$RECAP_DIR/cli.mjs" publish "$RECAP_DIR/recap.json" --endpoint {{RECAP_ORIGIN}}
```

- To update an existing link later: pass `--id <id> --token <manageToken>` to `publish`.
- To delete a link later: run `node "$RECAP_DIR/cli.mjs" delete <id> --token <manageToken> --endpoint {{RECAP_ORIGIN}}` (or delete directly from `manageUrl` in the browser).

Return to the user:
1. **Owner edit & preview link** (`manageUrl` — lets them toggle cost/hours/focus, tweak text, or delete directly in the browser without leaking the token)
2. **Public share link** (`url`) and **manage token** (`manageToken`)
3. A brief 3-line summary of their totals, reminding them they can export 9:16 Instagram Story posters, White/Black transparent stickers, photo overlays, and 16:9 X/Slack cards right on the page.
