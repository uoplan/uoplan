/**
 * What a link preview shows of a shared timetable. Previews read the page without running
 * it, so its tags have to be right in the HTML.
 */

import { decodeShare } from "@uoplan/exchange/share";
import type { Env } from "./env.js";
import { describe, languageOf } from "./preview/text.js";

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
export const escape = (text: string): string => text.replaceAll(/[&<>"]/g, (c) => ESCAPES[c]);

/** Puts other values in the page's `og:` tags. */
export function withTags(page: string, tags: Record<string, string>): string {
  return page.replaceAll(
    /(<meta property="(og:[a-z:]+)" content=")[^"]*"/g,
    (tag, start: string, name: string) =>
      Object.hasOwn(tags, name) ? `${start}${escape(tags[name])}"` : tag,
  );
}

/** The timetable's page. The site itself never asks for it: only a fresh visit gets here. */
export async function sharedPage(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const code = url.searchParams.get("t") ?? "";
  const shared = decodeShare(code);
  if (!shared || !["GET", "HEAD"].includes(request.method)) return env.ASSETS.fetch(request);

  const response = await env.ASSETS.fetch(new URL(url.pathname, url));
  if (!response.ok) return response;
  const language = languageOf(url);
  const { title, description } = describe(shared, language);
  const page = withTags(await response.text(), {
    "og:title": title,
    "og:description": description,
    "og:image": `${url.origin}/api/preview/${code}.png${language === "fr" ? "?l=fr" : ""}`,
    "og:url": url.href,
  });
  const headers = new Headers(response.headers);
  headers.delete("ETag");
  headers.delete("Content-Length");
  return new Response(page, { headers });
}
