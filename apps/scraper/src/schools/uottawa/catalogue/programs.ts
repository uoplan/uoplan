import * as cheerio from "cheerio";
import { fetchHtml } from "../../../shared/http.ts";
import { urlToSlug } from "./links.ts";
import { parseElectiveRequirement, parseUnits } from "../../../catalogue/requirements.ts";
import { ProgramRequirementSchema, ProgramSchema } from "../../../catalogue/schema.ts";
import type { Program, ProgramRequirement } from "../../../catalogue/schema.ts";

/**
 * Headers that open a choice list even when the rows under it are not indented.
 * Other colon headers ("Fall Term:") precede ordinary required courses.
 */
const CHOICE_HEADER_RE = /(?:\bfrom\b|\bparmi\b|\bat (?:least|most) one\b|\baccepted as\b)[^:]*:$/i;

export async function scrapeProgram(url: string): Promise<Program> {
  return parseProgramHtml(await fetchHtml(url), url);
}

export function parseProgramHtml(html: string, url: string): Program {
  const $ = cheerio.load(html);
  const title = $("#page-title-area>h1, h1.page-title")
    .first()
    .text()
    .replaceAll(/\s+/g, " ")
    .trim();

  const requirements: ProgramRequirement[] = [];
  let currentGroup: ProgramRequirement | null = null;
  // The current group takes the unindented course rows that follow it.
  let openList = false;

  function pushSectionHeader(title: string, isIndented: boolean): void {
    currentGroup = null;
    openList = false;
    requirements.push(
      ProgramRequirementSchema.parse({
        type: "section",
        title,
        indented: isIndented || undefined,
      }),
    );
  }

  $("table.sc_courselist tr").each((_, el) => {
    const rowClass = $(el).attr("class") || "";
    if (rowClass.includes("listsum")) return;

    const isIndented =
      $(el).find('div[style*="margin-left"]').length > 0 ||
      $(el).find(".blockind").length > 0 ||
      $(el).find(".commentindent").length > 0;

    const isHeaderRow = $(el).find("th").length > 0;
    const isSectionHeader = $(el).find(".areaheader").length > 0;

    if (isHeaderRow) {
      if (isSectionHeader) {
        pushSectionHeader($(el).text().replaceAll(/\s+/g, " ").trim(), isIndented);
      }
      return;
    }

    if (isSectionHeader) {
      pushSectionHeader($(el).text().replaceAll(/\s+/g, " ").trim(), isIndented);
      return;
    }

    let code = $(el).find("td.codecol").text().replaceAll(/\s+/g, " ").trim();
    const rowTitle = $(el).find("td.titlecol").text().replaceAll(/\s+/g, " ").trim();
    const hours = $(el).find("td.hourscol").text().replaceAll(/\s+/g, " ").trim();
    const credits = hours ? parseUnits(hours) : undefined;

    let isOr = false;
    if ($(el).find(".orclass").length > 0) isOr = true;
    if (code.startsWith("or ")) {
      isOr = true;
      code = code.slice(3).trim();
    }

    const isComment = $(el).find(".courselistcomment").length > 0;

    if (isComment) {
      openList = false;
      const commentText = $(el).find(".courselistcomment").text().replaceAll(/\s+/g, " ").trim();
      const parsedNode = parseElectiveRequirement(commentText, credits);
      const parsedWithIndent: ProgramRequirement = {
        ...parsedNode,
        indented: isIndented || undefined,
      };

      if (isIndented && currentGroup && currentGroup.options) {
        currentGroup.options.push(parsedWithIndent);
      } else {
        if (commentText.endsWith(":") || commentText.toLowerCase().includes("from:")) {
          currentGroup = {
            type: "group",
            title: commentText,
            credits:
              credits ?? (CHOICE_HEADER_RE.test(commentText) ? parsedNode.credits : undefined),
            options: [],
            indented: isIndented || undefined,
          };
          requirements.push(currentGroup);
          openList = CHOICE_HEADER_RE.test(commentText);
        } else {
          currentGroup = null;
          requirements.push(parsedWithIndent);
        }
      }
      return;
    }

    if (code) {
      // "BIL 5101/5501" is either of two courses.
      const pair = code.match(/^([A-Z]{3,4}) (\d{4,5})\/(\d{4,5})$/);
      const codes = pair ? [`${pair[1]} ${pair[2]}`, `${pair[1]} ${pair[3]}`] : [code];
      const courseReqs = codes.map<ProgramRequirement>((each, i) => ({
        type: isOr || i > 0 ? "or_course" : "course",
        code: each,
        title: rowTitle || undefined,
        credits,
        indented: isIndented || undefined,
      }));

      if ((isIndented || openList) && currentGroup && currentGroup.options) {
        currentGroup.options.push(...courseReqs);
      } else {
        currentGroup = null;
        requirements.push(...courseReqs);
      }
    } else if (rowTitle || hours) {
      openList = false;
      const parsedNode = parseElectiveRequirement(rowTitle, credits);
      const parsedWithIndent: ProgramRequirement = {
        ...parsedNode,
        indented: isIndented || undefined,
      };
      if (isIndented && currentGroup && currentGroup.options) {
        currentGroup.options.push(parsedWithIndent);
      } else {
        currentGroup = null;
        requirements.push(parsedWithIndent);
      }
    }
  });

  return ProgramSchema.parse({
    title,
    url,
    slug: urlToSlug(url),
    requirements,
  });
}
