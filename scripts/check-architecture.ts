/**
 * Keeps the parts of the repository apart:
 *
 *   data <- { degree, exchange, planner -> engine } <- { web, native, scraper, worker }
 *
 * - a package uses only the workspace packages listed for it here;
 * - nothing reaches into another package's files past its exports;
 * - facts about a school (names, domains) live in one place.
 */

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");

/** Workspace packages each one may use. */
const MAY_USE: Record<string, string[]> = {
  "packages/data": [],
  "packages/engine": [],
  "packages/degree": ["data"],
  "packages/exchange": ["data"],
  "packages/planner": ["data", "engine"],
  "apps/scraper": ["data"],
  "apps/worker": [],
  "apps/web": ["data", "degree", "engine", "exchange", "planner"],
  "apps/native": ["data", "degree", "engine", "exchange", "planner"],
};

/** Everything else asks `packages/data/src/school.ts`. */
const SCHOOL_FACTS =
  /uottawa\.ca|carleton\.ca|University of Ottawa|Université d.Ottawa|Carleton University/;
const MAY_NAME_SCHOOLS = [
  /^packages\/data\/src\/school\.ts$/,
  /^apps\/scraper\//,
  /^apps\/web\/(index\.html|scripts\/|src\/pages\/about\/)/,
  /^apps\/native\/(app\.config\.ts|app\.json)/,
  /\.test\.tsx?$/,
  /fixtures/,
];

const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "apps", "packages"], {
  cwd: ROOT,
  encoding: "utf8",
  maxBuffer: 1 << 26,
})
  .split("\n")
  .filter((file) => /\.tsx?$/.test(file) && existsSync(join(ROOT, file)));

const problems: string[] = [];
for (const file of files) {
  const home = file.split("/").slice(0, 2).join("/");
  const allowed = MAY_USE[home];
  // Standalone projects, which are not part of the workspace.
  if (home === "apps/marketing" || home === "apps/cli") continue;
  if (!allowed) {
    problems.push(`${home} is not listed in scripts/check-architecture.ts`);
    continue;
  }
  const source = readFileSync(join(ROOT, file), "utf8");
  for (const [, name] of source.matchAll(/["']@uoplan\/([a-z-]+)/g)) {
    if (!allowed.includes(name)) problems.push(`${file} may not use @uoplan/${name}`);
  }
  // Test files that both sides read are the exception.
  if (/from "(\.\.\/)+(apps|packages)\/(?!.*\/fixtures\/)/.test(source)) {
    problems.push(`${file} reaches into another package`);
  }
  const fact = SCHOOL_FACTS.exec(source)?.[0];
  if (fact && !MAY_NAME_SCHOOLS.some((place) => place.test(file))) {
    problems.push(`${file} names a school ("${fact}"); put that in packages/data/src/school.ts`);
  }
}

for (const problem of new Set(problems)) console.error(problem);
if (problems.length > 0) process.exit(1);
console.log(`${files.length} files keep to the architecture.`);
