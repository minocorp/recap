# Recap

Everything you said to AI agents this year, poured onto your screen ([recap.minocorp.io](https://recap.minocorp.io)).

Every piece is one message. The same pieces rearrange themselves to answer one question after another: how much you said, how many tokens it took, what it was for, and which day was the busiest. The last screen puts the year on one page that you can save as an image or share as a link.

Your messages never leave your computer. Why it is built this way is in [docs/product.md](docs/product.md) (Korean).

## See your own

```bash
curl -fsSL https://recap.minocorp.io/cli.mjs -o recap.mjs && node recap.mjs
```

Needs Node.js 20 or later. It reads Claude Code, Codex, Cursor, Gemini CLI, Antigravity and OpenCode logs, plus a ChatGPT or Claude.ai export with `--export <path>`. The page opens on `localhost` and is not allowed to contact any other address.

Claude Code deletes its logs, and the token counts in them, after 30 days. Each run saves the counts as numbers only in `~/.recap`, so running it once a month (or `node recap.mjs count`) keeps the year complete.

## Packages

- `packages/show` (`@minocorp/recap-show`): the show itself, in plain TypeScript with canvas 2D and [Rapier](https://rapier.rs) for physics. Used by both the website and the local page. Also holds the link format and the Korean and English texts.
- `packages/cli` (`@minocorp/recap`): the collector and the local server, built into one file with nothing to install.
- `packages/web` (`@minocorp/recap-web`): the Next.js site. `/` plays an invented example, `/f/<year>-<messages>-<tokens>#<numbers>` opens a shared page, and `/cli.mjs` and `/SKILL.md` serve the collector and its agent instructions.
- `packages/schema` (`@minocorp/recap-schema`): the data format of recaps published with older versions. Those links (`/r/<id>`) still open, and their owners can still edit and delete them.

## Development

```bash
mise install
pnpm install
pnpm build
pnpm dev
```

Open `http://localhost:3000` for the example. To open your own year with the local build:

```bash
node packages/cli/dist/cli.js --site http://localhost:3000
```

Run `pnpm test` and `pnpm typecheck` before opening a pull request. Both need `pnpm build` first, because the packages use each other's built files.

## Storage

Friend links store nothing on the server. Storage is only used by recaps published with older versions:

- **Local default**: JSON files under `.data/recaps/` (gitignored).
- **Production (Cloudflare R2 or S3)**: set `RECAP_S3_BUCKET`, `RECAP_S3_ENDPOINT`, `RECAP_S3_ACCESS_KEY_ID`, `RECAP_S3_SECRET_ACCESS_KEY`, `NEXT_PUBLIC_SITE_URL`, and optionally `RECAP_ADMIN_TOKEN`.
