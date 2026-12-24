/**
 * The first page of S-Reports links to each term: `a.aspx?s=…` for the newer ones, and
 * `rpvl.aspx?rid=…` or `rpvlf.aspx?rid=…` for the older ones.
 */

import * as fs from "node:fs/promises";
import * as cheerio from "cheerio";
import type { Got } from "got";
import { S_REPORTS_URL } from "./auth.ts";
import { LANDING_FILE } from "./cache.ts";
import { normalizeWhitespace } from "../../../shared/text.ts";
import { labelToTermId } from "./termId.ts";

export interface TermLink {
  /** Display label, e.g. "Fall 2025". */
  label: string;
  /** Absolute Bluera entry URL. */
  url: string;
  /** PeopleSoft STRM id, e.g. "2259". */
  termId: string;
  /** Whether this is the legacy `rpvlf.aspx` viewer (format may differ). */
  legacy: boolean;
}

export function parseLandingTermLinks(html: string): TermLink[] {
  const $ = cheerio.load(html);
  const seen = new Set<string>();
  const links: TermLink[] = [];

  $("a[href]").each((_, el) => {
    const href = $(el).attr("href") ?? "";
    if (!href.includes("bluera.com")) return;
    if (!/\.aspx\?/i.test(href)) return;

    const label = normalizeWhitespace($(el).text());
    const termId = labelToTermId(label);
    if (!termId) return;

    const url = href.replace(/^http:/, "https:");
    if (seen.has(termId)) return;
    seen.add(termId);

    links.push({ label, url, termId, legacy: /rpvlf\.aspx/i.test(href) });
  });

  return links;
}

export async function fetchLandingTermLinks(client: Got): Promise<TermLink[]> {
  // The uozone2 (Drupal) landing session is short-lived and intermittently bounces
  // to the SSO login even while the downstream Bluera session is still valid,
  // yielding zero links. The login flow snapshots the authenticated landing markup;
  // fall back to it (the Bluera entry URLs in it stay usable for the session).
  let links: TermLink[] = [];
  try {
    const res = await client.get(S_REPORTS_URL);
    links = parseLandingTermLinks(res.body);
  } catch {
    // fall through to the snapshot
  }
  if (links.length > 0) return links;

  try {
    const html = await fs.readFile(LANDING_FILE, "utf-8");
    const cached = parseLandingTermLinks(html);
    if (cached.length > 0) {
      console.log(
        `Live landing returned no terms; using ${String(cached.length)} from the ` +
          `cached login snapshot (${LANDING_FILE}).`,
      );
      return cached;
    }
  } catch {
    // no snapshot available
  }
  return links;
}
