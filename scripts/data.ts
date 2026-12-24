/**
 * Gets the site's data ready. See docs/data.md.
 *
 *   pnpm data              download the scraped data if there is none, then pack what changed
 *   pnpm data --refresh    download it again first
 *   pnpm data:fetch        only download; `--school=<id>` for one school
 *   DATA_DIR=… pnpm data   pack the data in that folder and download nothing
 *
 * DATA_FETCH_REMOTE is the repository to download from, if not `origin`.
 */

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { SCHOOLS } from "../packages/data/src/school.ts";

const ROOT = join(import.meta.dirname, "..");
const CACHE = join(ROOT, ".cache");
const CLONE = join(CACHE, "data-branch");
const STAMP = join(CACHE, "data.stamp");
const LOCAL = join(ROOT, "apps/scraper/data");
const GENERATED = join(ROOT, "packages/data/src/generated.ts");
const SITE = join(ROOT, "apps/web/public/data");

const { values, positionals } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  allowPositionals: true,
  options: { refresh: { type: "boolean", default: false }, school: { type: "string" } },
});
if (values.school && !Object.hasOwn(SCHOOLS, values.school)) {
  throw new Error(`There is no school "${values.school}".`);
}

const git = (...args: string[]) =>
  execFileSync("git", args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });

/** Copies the `data` branch to apps/scraper/data. Files that are only here, as in `raw/`, stay. */
function fetchData(): void {
  const wanted = values.school ? [values.school] : Object.keys(SCHOOLS);
  const missing = wanted.filter(
    (school) => values.refresh || !existsSync(join(LOCAL, school, "terms.json")),
  );
  if (missing.length === 0) {
    console.log("The scraped data is here. `pnpm data --refresh` downloads it again.");
    return;
  }
  const remote = process.env.DATA_FETCH_REMOTE || git("remote", "get-url", "origin").trim();
  console.log(`Downloading the scraped data of ${missing.join(" and ")}…`);
  rmSync(CLONE, { recursive: true, force: true });
  git("clone", "--quiet", "--depth=1", "--single-branch", "--branch=data", remote, CLONE);
  for (const school of missing) {
    const from = join(CLONE, "apps/scraper/data", school);
    if (!existsSync(from)) throw new Error(`The data branch has nothing for ${school}.`);
    cpSync(from, join(LOCAL, school), { recursive: true });
  }
  rmSync(CLONE, { recursive: true, force: true });
}

/** Changes when the data or the code that packs it does. */
function stamp(data: string): string {
  const hash = createHash("sha256").update(data);
  for (const folder of [data, join(ROOT, "apps/scraper/src"), join(ROOT, "packages/data/src")]) {
    for (const file of readdirSync(folder, { recursive: true, encoding: "utf8" }).sort()) {
      const path = join(folder, file);
      if (path === GENERATED || !/\.(json|ts)$/.test(file)) continue;
      const { size, mtimeMs } = statSync(path);
      hash.update(`${file} ${size} ${mtimeMs}\n`);
    }
  }
  return hash.digest("hex");
}

/** Whether the index files that generated.ts names are there. */
function isPacked(): boolean {
  if (!existsSync(GENERATED)) return false;
  const indices = [...readFileSync(GENERATED, "utf8").matchAll(/(\w+): "(.+)"/g)];
  return (
    indices.length > 0 && indices.every(([, school, file]) => existsSync(join(SITE, school, file)))
  );
}

function packData(): void {
  const now = stamp(process.env.DATA_DIR || LOCAL);
  if (isPacked() && existsSync(STAMP) && readFileSync(STAMP, "utf8") === now) {
    console.log("The site's data is up to date.");
    return;
  }
  const cli = join(ROOT, "apps/scraper/src/cli.ts");
  execFileSync(process.execPath, [cli, "pack"], { stdio: "inherit" });
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(STAMP, now);
}

const onlyFetch = positionals[0] === "fetch";
if (onlyFetch || !process.env.DATA_DIR) fetchData();
if (!onlyFetch) packData();
