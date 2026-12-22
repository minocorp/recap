# Recap

Local-first AI agent year-in-review and Instagram share studio.

Your own AI coding agent runs a deterministic local collector over your agent logs, writes a concise redacted summary, and publishes a clean JSON payload to Recap for an interactive Story, Full Report, and 1080×1920 PNG exports (Poster, Transparent Sticker, Photo Overlay, and 4:5 Feed Carousel).

## Packages

- `packages/schema` (`@minocorp/recap-schema`): Zod `1.0` schema, compact number & USD formatters, semantic agent colors, sparse auto-zoom timeline builder, and demo fixtures (`sparse`, `typical`, `heavy`).
- `packages/cli` (`@minocorp/recap`): Offline local log collector (`Claude Code`, `Codex CLI`, `Antigravity`, `Gemini CLI`, `OpenCode`, ChatGPT/Claude exports, optional local Git stats), secret/path redactor, `digest.md` generator, validator, and publisher.
- `packages/web` (`@minocorp/recap-web`): Next.js App Router app serving `/`, `/SKILL.md`, `/r/[id]`, `/demo/[profile]`, `/preview`, `/api/recaps`, and `/api/recaps/[id]/og.png`.
- `skill/SKILL.md`: Agent instructions served at `/SKILL.md`.

## Development

```bash
mise install
pnpm install
pnpm dev
```

Open `http://localhost:3000` (demos at `/demo/sparse`, `/demo/typical`, `/demo/heavy`).

### Local CLI Collector

```bash
pnpm --filter @minocorp/recap exec tsx src/cli.ts collect --year 2026 --out /tmp/recap
pnpm --filter @minocorp/recap exec tsx src/cli.ts validate /tmp/recap/recap-draft.json
pnpm --filter @minocorp/recap exec tsx src/cli.ts publish /tmp/recap/recap-draft.json --endpoint http://localhost:3000
```

## Storage Configuration

- **Local default**: Stores recaps under `.data/recaps/` (gitignored).
- **Production (Cloudflare R2 / S3)**: Set `RECAP_S3_BUCKET`, `RECAP_S3_ENDPOINT`, `RECAP_S3_ACCESS_KEY_ID`, `RECAP_S3_SECRET_ACCESS_KEY`, and `NEXT_PUBLIC_SITE_URL`.
