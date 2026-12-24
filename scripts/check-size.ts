/** What a first visit to the timetable downloads, compressed. Fails when it grows past its limit. */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { brotliCompressSync, constants } from "node:zlib";

/** Kilobytes. Raise one only on purpose. */
const LIMITS = { script: 135, style: 10, font: 25, engine: 90, data: 230 };

const DIST = join(import.meta.dirname, "../apps/web/dist/client");
const assets = join(DIST, "assets");
const sizes = { script: 0, style: 0, font: 0, engine: 0, data: 0 };

const add = (kind: keyof typeof sizes, file: string) => {
  const bytes = readFileSync(file);
  // Cloudflare compresses about this hard.
  const params = { [constants.BROTLI_PARAM_QUALITY]: 5 };
  sizes[kind] += (kind === "font" ? bytes : brotliCompressSync(bytes, { params })).length / 1000;
};

const seen = new Set<string>();
/** A script and everything it imports at once. */
const follow = (name: string) => {
  if (seen.has(name)) return;
  seen.add(name);
  add("script", join(assets, name));
  const source = readFileSync(join(assets, name), "utf8");
  for (const [, next] of source.matchAll(/(?:from|import)\s*["']\.\/([^"']+\.js)["']/g))
    follow(next);
};

const page = readFileSync(join(DIST, "index.html"), "utf8");
for (const [, name] of page.matchAll(/(?:src|href)="\/assets\/([^"]+\.js)"/g)) follow(name);
for (const [, name] of page.matchAll(/href="\/assets\/([^"]+\.css)"/g))
  add("style", join(assets, name));
for (const name of readdirSync(assets)) {
  if (name.endsWith(".woff2")) add("font", join(assets, name));
  if (name.endsWith(".wasm")) add("engine", join(assets, name));
}
const data = join(DIST, "data/uottawa");
const index = readdirSync(data).find((name) => name.startsWith("index."));
if (index) add("data", join(data, index));

let over = false;
for (const [kind, size] of Object.entries(sizes)) {
  const limit = LIMITS[kind as keyof typeof LIMITS];
  if (size > limit) over = true;
  console.log(`${kind.padEnd(8)}${size.toFixed(0).padStart(5)} kB of ${limit}`);
}
if (over) {
  console.error("Larger than allowed. Load it later, or raise the limit in scripts/check-size.ts.");
  process.exit(1);
}
