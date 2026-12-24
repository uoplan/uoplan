/** Serves `dist/client` the way Cloudflare does: pages without `.html`, else the app. */

import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const DIST = join(import.meta.dirname, "../dist/client");
const TYPES: Record<string, string> = {
  ".css": "text/css",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".wasm": "application/wasm",
  ".woff2": "font/woff2",
  ".xml": "application/xml",
};

const isFile = (path: string) => existsSync(path) && statSync(path).isFile();

createServer((request, response) => {
  const { pathname } = new URL(request.url ?? "/", "http://localhost");
  const path = join(DIST, normalize(decodeURIComponent(pathname)));
  const found = [path, `${path}.html`, join(path, "index.html")].find(isFile);
  if (!found && pathname.startsWith("/api/")) return response.writeHead(503).end();
  // A missing data file gets the app's page too, as on the real site.
  const file = found ?? join(DIST, "index.html");
  response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
  return response.end(readFileSync(file));
}).listen(Number(process.argv[2]));
