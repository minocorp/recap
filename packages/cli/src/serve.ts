// Shows the record on this computer only. The page may not contact any other address.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";
import code from "local-page-code";
import type { YearRecord } from "./record.js";

const PAGE = `<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Recap</title>
<link rel="icon" href="data:,">
<body></body>
<script type="module" src="app.js"></script>
`;

const HEADERS = {
  "cache-control": "no-store",
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  // Even a bug in the page could not send your messages anywhere: it can only talk to this server.
  "content-security-policy": "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; connect-src 'self'; img-src data: blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};

/** Stop by itself when the page has been closed for a while. */
const IDLE_MS = 60 * 60 * 1000;

export async function serve(record: YearRecord, { site, port = 0 }: { site: string; port?: number }): Promise<{ url: string; server: http.Server }> {
  // Other programs on this computer can reach the port, but not guess the address.
  const key = randomBytes(12).toString("base64url");
  const files: Record<string, [type: string, body: string]> = {
    "": ["text/html; charset=utf-8", PAGE],
    "app.js": ["text/javascript; charset=utf-8", code],
    "record.json": ["application/json", JSON.stringify({ record, site })],
  };
  let hosts = new Set<string>();
  const server = http.createServer((req, res) => {
    idle.refresh();
    // Another site must not be able to reach this through a rebound host name.
    const from = req.headers["sec-fetch-site"];
    const path = (req.url ?? "").split("?")[0]!;
    const file = path.startsWith(`/${key}/`) ? files[path.slice(key.length + 2)] : undefined;
    if (!hosts.has(req.headers.host ?? "") || (from && from !== "same-origin" && from !== "none")) res.writeHead(403, HEADERS).end();
    else if (!file || req.method !== "GET") res.writeHead(404, HEADERS).end();
    else res.writeHead(200, { ...HEADERS, "content-type": file[0] }).end(file[1]);
  });
  const idle = setTimeout(() => server.close(() => process.exit(0)).closeAllConnections(), IDLE_MS).unref();
  await new Promise<void>((done, fail) => {
    server.once("error", fail);
    server.listen(port, "127.0.0.1", done);
  });
  const at = (server.address() as AddressInfo).port;
  hosts = new Set([`127.0.0.1:${at}`, `localhost:${at}`]);
  return { url: `http://localhost:${at}/${key}/`, server };
}

export function openBrowser(url: string): void {
  const [command, args]: [string, string[]] = process.platform === "darwin" ? ["open", [url]] : process.platform === "win32" ? ["cmd", ["/c", "start", "", url]] : ["xdg-open", [url]];
  // The address is printed as well, so a computer without a browser is not a problem.
  spawn(command, args, { stdio: "ignore", detached: true }).on("error", () => {}).unref();
}
