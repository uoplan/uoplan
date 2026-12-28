/**
 * Runs after `vite build`. Writes the title, description and text of every page, which the
 * Worker puts in the page someone asks for (`packages/data/src/pages.ts`), and the sitemaps.
 *
 *     node scripts/pages.ts [folder of the built site]
 */

import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { INDEX_FILES } from "@uoplan/data/generated";
import { pageFile, pageKey } from "@uoplan/data/pages";
import type { PageText } from "@uoplan/data/pages";
import { SCHOOLS } from "@uoplan/data/school";
import { courses, faculties, professors, programs, subjects } from "./pages/catalogue.ts";
import { filesOf } from "./pages/data.ts";
import { sitemap, sitemapIndex, STYLE, textOf } from "./pages/html.ts";
import { mainPages } from "./pages/main.ts";

/** The host takes 20,000 files. */
const LIMIT = 19_000;

const site = process.argv[2] ?? join(import.meta.dirname, "../dist/client");
const assets = readdirSync(join(site, "assets"));
const html = readFileSync(join(site, "index.html"), "utf8");
if (html.includes(STYLE)) throw new Error("Run `vite build` first");

function write(file: string, content: string): void {
  const path = join(site, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

/** "CoursePage" → tags for "CoursePage-B4x_9aQz.js" and its styles. */
function code(component: string): string {
  const isOurs = new RegExp(`^${component}-[\\w-]{8}\\.(js|css)$`);
  return assets
    .filter((file) => isOurs.test(file))
    .map((file) =>
      file.endsWith("js")
        ? `<link rel="modulepreload" crossorigin href="/assets/${file}">`
        : `<link rel="stylesheet" crossorigin href="/assets/${file}">`,
    )
    .join("\n    ");
}

// Tells installed phone apps which data is the newest.
for (const [school, index] of Object.entries(INDEX_FILES)) {
  write(`latest/${school}.json`, JSON.stringify({ index }));
}

const schools = Object.values(SCHOOLS).map(filesOf);
const lists = {
  courses: schools.flatMap(courses),
  professors: schools.flatMap(professors),
  programs: schools.flatMap(programs),
  misc: schools.flatMap((files) => [...mainPages(files), ...faculties(files), ...subjects(files)]),
};
const sitemaps = Object.entries(lists).map(([name, pages]) => {
  const file = `sitemap/${name}.xml`;
  write(file, sitemap(pages.filter((page) => !page.unlisted).map(({ path }) => path)));
  return file;
});
write("sitemap.xml", sitemapIndex(sitemaps));

// Only the scripts written in the page itself need naming in the security policy.
const hashes = [...html.matchAll(/<script>(.*?)<\/script>/gs)].map(
  ([, script]) => `'sha256-${createHash("sha256").update(script).digest("base64")}'`,
);
const headers = readFileSync(join(site, "_headers"), "utf8");
write("_headers", headers.replace("INLINE_SCRIPTS", hashes.join(" ")));

write(
  "index.html",
  html.replace("</head>", () => `${STYLE}\n  </head>`),
);

const files = new Map<string, Record<string, PageText>>();
const taken = new Set<string>();
function save(address: string, text: PageText): void {
  const key = pageKey(address);
  if (taken.has(key)) return;
  taken.add(key);
  const file = pageFile(key);
  files.set(file, { ...files.get(file), [key]: text });
}

const pages = Object.values(lists).flat();
const made = pages.map((page) => ({ page, text: textOf(page, code) }));
for (const { page, text } of made) save(page.path, text);
// Last, so that another address never takes the place of a page's own.
for (const { page, text } of made) for (const address of page.also ?? []) save(address, text);
for (const [file, texts] of files) write(file, JSON.stringify(texts));

const total = readdirSync(site, { recursive: true, withFileTypes: true }).filter((entry) =>
  entry.isFile(),
).length;
console.log(`pages: wrote ${pages.length} pages, ${total} files in all`);
if (total > LIMIT) throw new Error(`${total} files are too many for the host`);
