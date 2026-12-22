# Recap

Local-first AI agent year-in-review and social share studio (`recap.minocorp.io`).

Your AI coding agent (or terminal) runs a zero-dependency local collector over your agent logs, masks secrets and paths locally, and publishes a clean summary JSON for an interactive 9:16 Story, owner edit controls (`#manage=<token>`), and crisp PNG exports (9:16 Story Poster, White/Black Transparent Sticker, Photo Overlay, and 16:9 X/Slack Card).

## Packages

- `packages/schema` (`@minocorp/recap-schema`): Zod `1.0` schema, unified `buildRecapViewModel`, compact number & USD formatters, semantic agent colors, auto-zoom timeline & resampling, and demo fixtures (`sparse`, `typical`, `heavy`).
- `packages/cli` (`@minocorp/recap`): Offline local log collector (`Claude Code`, `Codex CLI`, `Cursor`, `Antigravity`, `Gemini CLI`, `OpenCode`, ChatGPT/Claude exports, optional local Git stats), multi-machine `merge`, secret/path redactor, `digest.md` generator, validator, publisher, and deleter.
- `packages/web` (`@minocorp/recap-web`): Next.js App Router app serving `/`, `/SKILL.md`, `/cli.mjs`, `/r/[id]`, `/demo/[profile]`, `/api/recaps`, `/api/recaps/[id]/og.png`, and `/api/health`.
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

Multi-machine merge & lifecycle commands:

```bash
node cli.mjs merge work.json personal.json --out merged.json
node cli.mjs publish merged.json --id <id> --token <manageToken> --endpoint https://recap.minocorp.io
node cli.mjs delete <id> --token <manageToken> --endpoint https://recap.minocorp.io
```

## Storage Configuration

- **Local default**: Atomic JSON files under `.data/recaps/` (gitignored).
- **Production (Cloudflare R2 / S3)**: Set `RECAP_S3_BUCKET`, `RECAP_S3_ENDPOINT`, `RECAP_S3_ACCESS_KEY_ID`, `RECAP_S3_SECRET_ACCESS_KEY`, `NEXT_PUBLIC_SITE_URL`, and optional `RECAP_ADMIN_TOKEN`.
