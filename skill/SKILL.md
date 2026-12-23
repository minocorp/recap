---
name: recap
description: Open the user's year of talking to AI agents (how much they said, tokens used, folders, busiest day) as an interactive page on their own computer.
---

# Recap

Recap reads the user's local agent logs and opens their year in a browser. It runs only on their computer and uploads nothing.

## Steps

1. Check that Node.js 20 or later is installed with `node --version`.
2. Download the collector into a new folder:

   ```bash
   RECAP_DIR=$(mktemp -d "${TMPDIR:-/tmp}/recap.XXXXXX")
   curl -fsSL {{RECAP_ORIGIN}}/cli.mjs -o "$RECAP_DIR/recap.mjs"
   ```

3. Run it **in the background**, because it keeps serving the page until it is stopped:

   ```bash
   node "$RECAP_DIR/recap.mjs" --year {{RECAP_YEAR}}
   ```

   It opens the browser by itself and prints an address such as `http://localhost:52011/…/`. Reading many gigabytes of logs takes a few seconds.
4. Give the user the printed address. Tell them that it opens only on their computer, and that the page itself has the buttons for saving an image or copying a link.

## Options

- `--year <YYYY>`: another year.
- `--export <path>`: also include a ChatGPT or Claude.ai `conversations.json`.
- `--no-open`: print the address without opening a browser.
- `count`: only save token counts. Claude Code deletes its logs after 30 days, so running this once a month keeps the year's total complete. Counts are kept in `~/.recap` as numbers only.

## Rules

- Do not read the raw log files or the page's data yourself, and do not repeat what the user wrote. The collector does everything that is needed.
- Do not upload, publish or send anything. The user decides what to share from the page.
- Do not schedule `count` or change any settings unless the user asks.
