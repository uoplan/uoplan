import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { SCHOOLS } from "@uoplan/data/school";
import type { SchoolId } from "@uoplan/data/school";
import { DATA_ROOT, dataPath } from "../shared/paths.ts";
import { pack } from "./pack.ts";
import type { Save } from "./pack.ts";
import { readSource } from "./source.ts";

const ROOT = path.resolve(import.meta.dirname, "../../../..");
const SITE = path.join(ROOT, "apps/web/public/data");
const GENERATED = path.join(ROOT, "packages/data/src/generated.ts");

const hash = (text: string) =>
  createHash("sha256").update(text).digest("base64url").slice(0, 8).replaceAll("-", "_");

/** Returns the name of the school's index file. */
async function packSchool(school: SchoolId, out: string): Promise<string> {
  const source = await readSource(dataPath(school));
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

  // A name says what is in the file, so one that is there with the right size is right. It is
  // left alone, because a development server may be reading it.
  const folders = new Set([...files.keys()].map((file) => path.dirname(path.join(out, file))));
  await Promise.all([...folders].map((folder) => mkdir(folder, { recursive: true })));
  await Promise.all(
    [...files].map(async ([file, text]) => {
      const target = path.join(out, file);
      const size = await stat(target).then(
        (found) => found.size,
        () => -1,
      );
      if (size !== Buffer.byteLength(text)) await writeFile(target, text);
    }),
  );

  const bytes = [...files.values()].reduce((sum, text) => sum + Buffer.byteLength(text), 0);
  console.log(`${school}: ${files.size} files, ${(bytes / 1e6).toFixed(1)} MB`);
  await removeOld(out, files);
  return index;
}

/** Keeps what is in use at every depth: "sections/2271.a1b2c3d4" and its neighbours differ. */
async function removeOld(out: string, files: Map<string, string>): Promise<void> {
  const used = new Set(
    [...files.keys()].flatMap((file) => {
      const parts = file.split("/");
      return parts.map((_, i) => path.join(...parts.slice(0, i + 1)));
    }),
  );
  const found = await readdir(out, { recursive: true });
  const old = found.filter((name) => !used.has(name));
  await Promise.all(old.map((name) => rm(path.join(out, name), { recursive: true, force: true })));
}

/**
 * Turns the scraped data into the files the site loads, and writes the names of the index
 * files to `packages/data/src/generated.ts`. With `folder` everything goes there instead.
 */
export async function packAll(folder?: string): Promise<void> {
  const out = folder ? path.resolve(folder) : SITE;
  const schools = (Object.keys(SCHOOLS) as SchoolId[]).filter((school) =>
    existsSync(dataPath(school, "terms.json")),
  );
  if (schools.length === 0) throw new Error(`No data in ${DATA_ROOT}. Run \`pnpm data\`.`);

  const entries = await Promise.all(
    schools.map(async (school) => [school, await packSchool(school, path.join(out, school))]),
  );
  const generated = `// Written by apps/scraper/src/pack/write.ts.
import type { SchoolId } from "./school.ts";

export const INDEX_FILES: Partial<Record<SchoolId, string>> = {
${entries.map(([school, index]) => `  ${school}: "${index}",\n`).join("")}};
`;
  const target = folder ? path.join(out, "generated.ts") : GENERATED;
  const before = await readFile(target, "utf8").catch(() => "");
  if (before !== generated) await writeFile(target, generated);
}
