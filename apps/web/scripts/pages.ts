/**
 * Runs after `vite build`. Gives pages an HTML file of their own, with the
 * title, description and text that search engines and link previews read, and
 * writes the sitemaps. Every page works without one: the host then answers
 * with the home page's file, and the app does the rest.
 *
 *     node scripts/pages.ts [folder of the built site]
 */

import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { INDEX_FILES } from "@uoplan/data/generated";
import { SCHOOLS } from "@uoplan/data/school";
import { courses, faculties, professors, programs, subjects } from "./pages/catalogue.ts";
import { filesOf } from "./pages/data.ts";
import { fileOf, render, sitemap, sitemapIndex } from "./pages/html.ts";
import type { Page } from "./pages/html.ts";
import { mainPages } from "./pages/main.ts";

/** The host takes 20,000 files. The data grows a little every term. */
const ROOM = 17_000;
const LIMIT = 19_000;

const site = process.argv[2] ?? join(import.meta.dirname, "../dist/client");
const assets = readdirSync(join(site, "assets"));
const html = readFileSync(join(site, "index.html"), "utf8");
if (html.includes('class="static"')) throw new Error("Run `vite build` first");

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
const main = schools.flatMap((files) => [
  ...mainPages(files),
  ...faculties(files),
  ...subjects(files),
]);
const programLists = schools.map(programs);
const programPages = programLists.flatMap(({ pages }) => pages);
const courseList = schools.flatMap(courses);
const professorList = schools.flatMap(professors);

const sitemaps = {
  "sitemap/courses.xml": courseList.map(({ path }) => path),
  "sitemap/professors.xml": professorList.map(({ path }) => path),
  "sitemap/programs.xml": [
    ...programPages.map(({ path }) => path),
    ...programLists.flatMap(({ older }) => older),
  ],
  "sitemap/misc.xml": main.map(({ path }) => path),
};
for (const [file, paths] of Object.entries(sitemaps)) write(file, sitemap(paths));
write("sitemap.xml", sitemapIndex(Object.keys(sitemaps)));

// Only the scripts written in the page itself need naming in the security policy.
const hashes = [...html.matchAll(/<script>(.*?)<\/script>/gs)].map(
  ([, script]) => `'sha256-${createHash("sha256").update(script).digest("base64")}'`,
);
const headers = readFileSync(join(site, "_headers"), "utf8");
write("_headers", headers.replace("INLINE_SCRIPTS", hashes.join(" ")));

const countFiles = (): number =>
  readdirSync(site, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile())
    .length;

const template = { html, code };
// `decodeURI` leaves "%23" alone, but the file is named with the "#" itself.
const save = (page: Page): void =>
  write(decodeURIComponent(fileOf(page.path)), render(page, template));

const always = [...main, ...programPages];
for (const page of always) save(page);
const room = Math.max(0, ROOM - countFiles());
const others = [...courseList, ...professorList].sort((a, b) => b.weight - a.weight);
for (const { make } of others.slice(0, room)) save(make());

const total = countFiles();
console.log(
  `pages: wrote ${always.length + Math.min(room, others.length)} of ${always.length + others.length} pages, ${total} files in all`,
);
if (total > LIMIT) throw new Error(`${total} files are too many for the host`);
