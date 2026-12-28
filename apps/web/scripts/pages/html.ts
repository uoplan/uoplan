/** Writes the HTML of pages and lists them for search engines. */

import type { PageText } from "@uoplan/data/pages";

export const ORIGIN = "https://uoplan.party";

export interface Page {
  /** "/explore/course/csi2110" */
  path: string;
  /** Other addresses of the same page. */
  also?: string[];
  /** Not worth finding in a search engine. */
  unlisted?: boolean;
  title: string;
  description: string;
  /** The same content as the app shows, as plain HTML. */
  body: string;
  /** The pages above this one: `[name, path]`. */
  trail?: [name: string, path: string][];
  /** The name of the file with the page's component. */
  component?: string;
  /** Data files the page needs, under `/data/`. The course list loads anyway. */
  data?: string[];
}

export const escape = (text: string): string =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

export const heading = (text: string): string => `<h1>${escape(text)}</h1>`;
export const paragraph = (text: string): string => (text ? `<p>${escape(text)}</p>` : "");
export const link = (path: string, name: string): string =>
  `<a href="${escape(path)}">${escape(name)}</a>`;
export const list = (items: string[]): string =>
  items.length > 0 ? `<ul>${items.map((item) => `<li>${item}</li>`).join("")}</ul>` : "";

/** Cuts at a word, at the length search engines show. */
export function shorten(text: string, length = 155): string {
  if (text.length <= length) return text;
  return `${text.slice(0, length).replace(/[\s,.;:]+\S*$/, "")}…`;
}

/** JSON-LD: facts about the page, in a form that search engines read. */
export const facts = (data: object): string =>
  `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", ...data }).replaceAll("<", String.raw`\u003c`)}</script>`;

function breadcrumb(page: Page): string {
  if (!page.trail) return "";
  const steps = [["uoPlan", "/"], ...page.trail, [page.title, page.path]];
  return facts({
    "@type": "BreadcrumbList",
    itemListElement: steps.map(([name, path], i) => ({
      "@type": "ListItem",
      position: i + 1,
      name,
      item: ORIGIN + path,
    })),
  });
}

/**
 * The app replaces the text as soon as it starts, usually well within a second.
 * Until then the text stays invisible, so that it does not flash; it is there
 * for slow connections, and for readers without JavaScript.
 */
export const STYLE = `<style>.static{width:100%;max-width:1240px;margin:0 auto;padding:93px 24px 40px;animation:static .2s 1s both}.static>*+*{margin-top:12px}@keyframes static{from{opacity:0}}</style>`;

/** `code` gives the tags that load a component, given its file name. */
export function textOf(page: Page, code: (component: string) => string): PageText {
  const title = escape(page.title.startsWith("uoPlan") ? page.title : `${page.title} | uoPlan`);
  const description = escape(page.description);
  const address = escape(ORIGIN + page.path);
  const head = [
    `<link rel="canonical" href="${address}">`,
    `<meta property="og:url" content="${address}">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    ...(page.data ?? []).map(
      (file) => `<link rel="preload" as="fetch" crossorigin href="/data/${escape(file)}">`,
    ),
    page.component ? code(page.component) : "",
    breadcrumb(page),
  ];
  return { title, description, head: head.filter(Boolean).join("\n    "), body: page.body };
}

export const sitemap = (paths: string[]): string =>
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((path) => `<url><loc>${escape(ORIGIN + path)}</loc></url>`).join("\n")}
</urlset>
`;

export const sitemapIndex = (files: string[]): string =>
  `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${files.map((file) => `<sitemap><loc>${ORIGIN}/${file}</loc></sitemap>`).join("\n")}
</sitemapindex>
`;
