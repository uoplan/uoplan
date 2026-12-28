/**
 * What a link preview shows of a shared timetable. Previews read the page without running
 * it, so its tags have to be right in the HTML.
 */

import { decodeShare } from "@uoplan/exchange/share";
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

/** Pages that say more to a link preview when there is a timetable in the address. */
const SHARED_PAGES = ["/schedule", "/carleton/schedule"];

/** The tags of a shared timetable; none for any other page. */
export function previewTags(url: URL): Record<string, string> {
  const code = url.searchParams.get("t") ?? "";
  const shared = SHARED_PAGES.includes(url.pathname) && decodeShare(code);
  if (!shared) return {};
  const language = languageOf(url);
  const { title, description } = describe(shared, language);
  return {
    "og:title": title,
    "og:description": description,
    "og:image": `${url.origin}/api/preview/${code}.png${language === "fr" ? "?l=fr" : ""}`,
    "og:url": url.href,
  };
}
