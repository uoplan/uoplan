/**
 * Writes the site's data files: `node src/cli/pack.ts [--school=<id>]`.
 * Reads `apps/scraper/data`, writes `apps/web/public/data` and
 * `packages/data/src/generated.ts`, which names each school's index file.
 */

import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { SCHOOLS } from "@uoplan/data/school";
import type { SchoolId } from "@uoplan/data/school";
import { pack } from "../pack/pack.ts";
import type { Save } from "../pack/pack.ts";
import { readSource } from "../pack/source.ts";

const ROOT = path.resolve(import.meta.dirname, "../../../..");
const DATA = process.env.DATA_DIR ?? path.join(ROOT, "apps/scraper/data");
const OUT = path.join(ROOT, "apps/web/public/data");

const hash = (text: string) =>
  createHash("sha256").update(text).digest("base64url").slice(0, 8).replaceAll("-", "_");

async function packSchool(school: SchoolId): Promise<string> {
  const source = await readSource(path.join(DATA, school));
  const files = new Map<string, string>();
  const save: Save = {
    file(name, content) {
      const text = JSON.stringify(content);
      const file = `${name}.${hash(text)}.json`;
      files.set(file, text);
      return file;
    },
    folder(name, contents) {
      const texts = [...contents].map(([key, content]) => [key, JSON.stringify(content)] as const);
      const folder = `${name}.${hash(JSON.stringify(texts))}`;
      for (const [key, text] of texts) files.set(`${folder}/${key}.json`, text);
      return folder;
    },
  };
  const today = new Date().toISOString().slice(0, 10);
  const index = save.file("index", pack(school, source, today, save));

  const out = path.join(OUT, school);
  await rm(out, { recursive: true, force: true });
  const folders = new Set([...files.keys()].map((f) => path.dirname(path.join(out, f))));
  await Promise.all([...folders].map((dir) => mkdir(dir, { recursive: true })));
  await Promise.all([...files].map(([file, text]) => writeFile(path.join(out, file), text)));

  const bytes = [...files.values()].reduce((sum, text) => sum + Buffer.byteLength(text), 0);
  console.log(`${school}: ${files.size} files, ${(bytes / 1e6).toFixed(1)} MB`);
  return index;
}

const present = (Object.keys(SCHOOLS) as SchoolId[]).filter((school) => existsSync(path.join(DATA, school, "terms.json")));
if (present.length === 0) throw new Error(`No data in ${DATA}. Run \`pnpm data:fetch\` first.`);
const entries = await Promise.all(
  present.map(async (school) => [school, await packSchool(school)] as const),
);
await writeFile(
  path.join(ROOT, "packages/data/src/generated.ts"),
  `// Written by apps/scraper/src/cli/pack.ts.
import type { SchoolId } from "./school.ts";

export const INDEX_FILES: Partial<Record<SchoolId, string>> = ${JSON.stringify(Object.fromEntries(entries), null, 2)};
`,
);
