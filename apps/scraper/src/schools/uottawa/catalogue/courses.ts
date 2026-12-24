import * as cheerio from "cheerio";
import { fetchHtml } from "../../../shared/http.ts";
import { extractPreviouslyAliases } from "./aliases.ts";
import {
  extractPrereqSentence,
  parseCoursePrerequisites,
} from "../../../catalogue/prerequisites.ts";
import { CourseSchema } from "../../../catalogue/schema.ts";
import type { Course, CoursePrereqNode } from "../../../catalogue/schema.ts";

/** Repairs spacing/punctuation glitches in catalogue prose (keeps French " : ; ? !"). */
export function tidyText(text: string): string {
  return (
    text
      .replaceAll("\u00ad", "")
      // "awareness.Part 3" (but not "B.Com", "Ph.D", URLs or decimals)
      .replaceAll(/(?<=\d{4}|[a-zàâçéèêëîïôûù)]{2})\.(?=[A-ZÀÉÈ][a-zàâçéèêëîïôûù])/g, ". ")
      .replaceAll(/ +([,.])(?=\s|$)/g, "$1")
      .replaceAll(/(?<!\.)\.\.(?!\.)/g, ".")
  );
}

export function tidyTitle(title: string): string {
  return tidyText(title).replaceAll(/(?<=[^\s(])\((?=[A-ZÀ-Ü]|[a-zà-ü]{3})/g, " (");
}

/** "Lecture, Lecture" → "Lecture". */
export function dedupeComponents(component: string): string {
  return Array.from(new Set(component.split(",").map((part) => part.trim()))).join(", ");
}

export async function scrapeCourses(url: string): Promise<Course[]> {
  const html = await fetchHtml(url);
  const $ = cheerio.load(html);
  const courses: Course[] = [];

  $(".courseblock").each((_, el) => {
    const titleBlock = $(el).find(".courseblocktitle").text().replaceAll(/\s+/g, " ").trim();
    const descBlock = tidyText(
      $(el).find(".courseblockdesc").text().replaceAll(/\s+/g, " ").trim(),
    );
    const extraBlock = $(el)
      .find(".courseblockextra:not(.highlight)")
      .text()
      .replaceAll(/\s+/g, " ")
      .trim();

    const prereqHighlight = $(el).find(".courseblockextra.highlight").first();
    let prereqText: string | undefined;
    let prerequisites: CoursePrereqNode | undefined;
    if (prereqHighlight.length > 0) {
      const rawPrereq = prereqHighlight.text();
      prereqText = extractPrereqSentence(rawPrereq);
      if (prereqText) {
        prerequisites = parseCoursePrerequisites(prereqText);
      }
    }

    const match = titleBlock.match(/^([A-Z]{3,4}\s*\d{4,5}[A-Z]?)\s+(.*)$/i);

    if (!match) {
      throw new Error(`Failed to parse course title block: "${titleBlock}" at ${url}`);
    }

    const code = match[1].replace(/\s+/, " ");
    let title = match[2];
    let credits = 0;

    const creditsMatch = title.match(/\(([^)]*?(?:units?|crédits?|crédit)[^)]*)\)$/i);
    if (creditsMatch) {
      title = title.slice(0, creditsMatch.index).trim();
      const numMatch = creditsMatch[1].match(/(\d+(?:\.\d+)?)/);
      if (numMatch) {
        credits = parseFloat(numMatch[1]);
      }
    }

    const componentMatch = extraBlock.match(/(?:Course Component|Volet)\s*:\s*(.*)/i);
    const component = componentMatch ? componentMatch[1] : undefined;

    const aliasSource = [component, descBlock].filter(Boolean).join(" ");
    const aliases = extractPreviouslyAliases(aliasSource, code);

    courses.push(
      CourseSchema.parse({
        code,
        title: tidyTitle(title),
        credits,
        description: descBlock,
        component: component === undefined ? undefined : dedupeComponents(component),
        ...(aliases.length > 0 ? { aliases } : {}),
        prereqText,
        // A few entries list only the course itself as its prerequisite.
        prerequisites:
          prerequisites?.type === "course" && prerequisites.code === code
            ? undefined
            : prerequisites,
      }),
    );
  });

  return courses;
}
