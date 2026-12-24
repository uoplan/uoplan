/** Serves `dist/client` the way Cloudflare does: pages without `.html`, else the app. */

import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { brotliCompressSync, constants } from "node:zlib";

const DIST = join(import.meta.dirname, "../dist/client");
const TYPES: Record<string, string> = {
  ".css": "text/css",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".wasm": "application/wasm",
  ".woff2": "font/woff2",
  ".xml": "application/xml",
};

/** The headers that _headers gives to every page, such as what scripts may run. */
const [, everywhere = ""] = readFileSync(join(DIST, "_headers"), "utf8").split(/^\/\*$/m);
const HEADERS: Record<string, string> = {};
for (const line of everywhere.split(/^\S/m)[0].split("\n")) {
  const [, name, value] = /^ +([\w-]+): (.+)$/.exec(line) ?? [];
  if (name) HEADERS[name] = value;
}

const compressed = new Map<string, Buffer>();
function compress(file: string): Buffer {
  const known = compressed.get(file);
  if (known) return known;
  const params = { [constants.BROTLI_PARAM_QUALITY]: 5 };
  const bytes = brotliCompressSync(readFileSync(file), { params });
  compressed.set(file, bytes);
  return bytes;
}

const isFile = (path: string) => existsSync(path) && statSync(path).isFile();

createServer((request, response) => {
  const { pathname } = new URL(request.url ?? "/", "http://localhost");
  const path = join(DIST, normalize(decodeURIComponent(pathname)));
  const found = [path, `${path}.html`, join(path, "index.html")].find(isFile);
  if (!found && pathname.startsWith("/api/")) return response.writeHead(503).end();
  // A missing data file gets the app's page too, as on the real site.
  const file = found ?? join(DIST, "index.html");
  const type = TYPES[extname(file)] ?? "application/octet-stream";
  if (/font|image\/png/.test(type)) {
    response.writeHead(200, { ...HEADERS, "content-type": type });
    return response.end(readFileSync(file));
  }
  response.writeHead(200, { ...HEADERS, "content-type": type, "content-encoding": "br" });
  return response.end(compress(file));
}).listen(Number(process.argv[2]));
