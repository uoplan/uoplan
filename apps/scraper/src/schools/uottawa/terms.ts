import * as cheerio from "cheerio";
import type { Term } from "../../shared/types.ts";
import { normalizeWhitespace } from "../../shared/text.ts";
import { openClassSearch } from "./peoplesoft.ts";

/** uOttawa says "Spring/Summer Term" for May to August. We say "Summer Term", which is shorter. */
export function normalizeTermName(name: string): string {
  return name.replaceAll(/spring\s*\/\s*summer/gi, "Summer");
}

export function parseTermDropdown(html: string): Term[] {
  const $ = cheerio.load(html);
  const terms = new Map<string, Term>();
  $("#CLASS_SRCH_WRK2_STRM\\$35\\$ option").each((_, option) => {
    const termId = ($(option).attr("value") ?? "").trim();
    const name = normalizeTermName(normalizeWhitespace($(option).text()));
    if (termId && name && !terms.has(termId)) terms.set(termId, { termId, name });
  });
  return [...terms.values()];
}

export async function fetchTerms(): Promise<Term[]> {
  return openClassSearch("the list of terms", (html) => {
    const terms = parseTermDropdown(html);
    return terms.length > 0 ? terms : null;
  });
}
