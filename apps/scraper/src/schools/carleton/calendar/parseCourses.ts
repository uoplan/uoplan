import * as cheerio from "cheerio";
import type { Course } from "../../../catalogue/schema.ts";
import {
  extractCourseCodes,
  normalizeCourseCode,
  normalizeWhitespace,
} from "../../../shared/text.ts";
import { parseCarletonPrereqs } from "./parsePrereqs.ts";

type CheerioNode = NonNullable<Parameters<cheerio.CheerioAPI>[0]>;

function textOf(html: string, br: string): string {
  return cheerio
    .load(`<div>${html.replaceAll(/<br\s*\/?>/gi, br)}</div>`)("div")
    .text();
}

/** What stands on the last line that begins with `label`. */
const after = (lines: string[], label: RegExp) =>
  lines.findLast((line) => label.test(line))?.replace(label, "");

/** Older years write "Prerequisite:". */
const PREREQUISITES = /^Prerequisite(?:s|\(s\))?\s*:\s*/i;
const PRECLUDES = /^Precludes(?: addit\w+)?(?: credit)?(?: for)*\b[\s:,.]*(?:None\.?$)?/i;

/** The lines below the description: prerequisites, class hours and so on. */
function extraLines($: cheerio.CheerioAPI, block: CheerioNode): string[] {
  const html = $(block).find(".coursedescadditional").first().html() ?? "";
  return textOf(html, "\n").split("\n").map(normalizeWhitespace);
}

function description($: cheerio.CheerioAPI, block: CheerioNode): string {
  const clone = $(block).clone();
  clone.find("strong, .coursedescadditional").remove();
  clone.find("br").replaceWith(" ");
  return normalizeWhitespace(clone.text());
}

/**
 * "COMP 1005 [0.5 credit] Introduction to Computer Science I". Graduate courses shared with
 * uOttawa have its code first: "COMP 5001 [0.5 credit] (CSI 5113) Foundations of…".
 */
function parseTitle($: cheerio.CheerioAPI, block: CheerioNode) {
  const title = $(block).find(".courseblocktitle").first();
  const source = title.length > 0 ? title : $(block).find("strong").first();
  const text = normalizeWhitespace(textOf(source.html() ?? "", " "));
  const match = text.match(
    /^([A-Z]{3,4}\s*\d{4,5}[A-Z]?)\s+\[(\d+(?:\.\d+)?)\s+credits?\]\s+(.+)$/i,
  );
  if (!match) throw new Error(`Failed to parse Carleton course title: ${text}`);
  return {
    code: normalizeCourseCode(match[1]),
    title: match[3].replace(/^\([A-Z]{3,4} ?\d{4}[^)]*\)\s*/, ""),
    credits: Number.parseFloat(match[2]),
  };
}

export function parseSubjectCourses(html: string): Course[] {
  const $ = cheerio.load(html);
  return $(".courseblock")
    .toArray()
    .map((block) => {
      const lines = extraLines($, block);
      const aliases = lines
        .filter((line) => /^Also listed as\b/i.test(line))
        .flatMap(extractCourseCodes);
      const prereqText = after(lines, PREREQUISITES);
      const precludes = after(lines, PRECLUDES);
      return {
        ...parseTitle($, block),
        description: description($, block),
        ...(aliases.length > 0 ? { aliases: [...new Set(aliases)] } : {}),
        ...(prereqText ? { prereqText, prerequisites: parseCarletonPrereqs(prereqText) } : {}),
        ...(precludes ? { precludes } : {}),
      };
    });
}
