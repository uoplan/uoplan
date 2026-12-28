/**
 * The page a visit starts on. Search engines and link previews read it without running it,
 * so its title and text have to be in the HTML. After that the site changes pages in the
 * browser, without the worker.
 */

import { fillPage, pageFile, pageKey } from "@uoplan/data/pages";
import type { PageText } from "@uoplan/data/pages";
import type { Env } from "./env.js";
import { previewTags, withTags } from "./share.js";

/** The text of a page, unless it is one the site does not know. */
async function textOf(url: URL, env: Env): Promise<PageText | undefined> {
  const key = pageKey(url.pathname);
  try {
    const response = await env.ASSETS.fetch(new URL(pageFile(key), url));
    const texts = await response.json<Record<string, PageText>>();
    return Object.hasOwn(texts, key) ? texts[key] : undefined;
  } catch (error) {
    // The page still works without it.
    // oxlint-disable-next-line no-console -- Worker logs
    console.error("No text for %s:", key, error);
    return undefined;
  }
}

export async function getPage(request: Request, env: Env): Promise<Response> {
  if (!["GET", "HEAD"].includes(request.method)) return env.ASSETS.fetch(request);

  const url = new URL(request.url);
  // Without the request's headers, as its ETag is of another page. The answer for an old
  // address is where it went, which is for the browser to follow.
  const [response, text] = await Promise.all([
    env.ASSETS.fetch(url, { redirect: "manual" }),
    textOf(url, env),
  ]);
  const isPage = response.ok && response.headers.get("Content-Type")?.startsWith("text/html");
  if (!isPage) return response;

  if (url.pathname !== "/" && url.pathname.endsWith("/")) {
    url.pathname = url.pathname.replace(/\/+$/, "");
    return Response.redirect(url.href, 301);
  }

  const html = await response.text();
  const page = text ? fillPage(html, text) : html;
  const headers = new Headers(response.headers);
  headers.delete("ETag");
  headers.delete("Content-Length");
  return new Response(withTags(page, previewTags(url)), { headers });
}
