import * as cheerio from "cheerio";
import type { Program, ProgramRequirement } from "@uoplan/domain/dataTypes";
import { normalizeCourseCode } from "@uoplan/domain/utils/courseUtils";
import { processRequirements } from "../../../catalogue/requirements.ts";

type CheerioNode = NonNullable<Parameters<cheerio.CheerioAPI>[0]>;
type CheerioSelection = ReturnType<cheerio.CheerioAPI>;

export type ParseProgramPageStats = {
  totalRequirements: number;
  parsedRequirements: number;
};

export type ParseProgramPageResult = {
  programs: Program[];
  unparsed: string[];
  stats: ParseProgramPageStats;
};

type RequirementParse = {
  requirement: ProgramRequirement;
  parsed: boolean;
};

function normalizeText(text: string): string {
  return text.replaceAll("\u00a0", " ").replaceAll(/\s+/g, " ").trim();
}

function parseCredits(text: string): number | undefined {
  const match = text.match(/(\d+(?:\.\d+)?)/);
  if (!match) return undefined;
  const value = Number.parseFloat(match[1]);
  return Number.isNaN(value) ? undefined : value;
}

/**
 * A course cell is one course, or several: `A & B` means both are required,
 * `A / B` (cross-listed, sometimes written `ENVE 3100/4003`) means either.
 * Returns the `&` parts, each a list of `/` alternatives.
 */
function parseCodeCell(text: string): { code: string; credits?: number }[][] {
  let subject = "";
  return normalizeText(text)
    .replace(/^or\s+/i, "")
    .split("&")
    .map((part) => {
      const credits = part.match(/\[(\d+(?:\.\d+)?)\]/)?.[1];
      return part.split("/").flatMap((alternative) => {
        const match = alternative.trim().match(/^([A-Z]{3,4})?\s*(\d{4,5}[A-Z]?)\b/i);
        subject = match?.[1] ?? subject;
        if (!match || !subject) return [];
        return [
          {
            code: normalizeCourseCode(`${subject} ${match[2]}`),
            credits: credits ? Number.parseFloat(credits) : undefined,
          },
        ];
      });
    })
    .filter((alternatives) => alternatives.length > 0);
}

const SUBJECT_LIST = String.raw`[A-Z]{3,4}\b(?:\s*(?:,|/|\bor\b|\band\b)\s*(?:(?:or|and)\s+)?[A-Z]{3,4}\b)*`;
/** "not in ANTH or SOCI", "(not CHEM or ERTH)"; not "excluding LING 1100". */
const EXCLUDED_SUBJECTS = new RegExp(
  String.raw`\b(?:[Nn]ot(?:\s+in)?|[Ee]xcluding)\s+(${SUBJECT_LIST})(?!\s*\d)`,
);

function subjectCodes(text: string, knownSubjects?: ReadonlySet<string>): string[] {
  const codes = Array.from(text.matchAll(/\b([A-Z]{3,4})\b/g), (match) => match[1]);
  return Array.from(new Set(codes)).filter((code) => knownSubjects?.has(code) ?? true);
}

function parseDisciplines(text: string, knownSubjects?: ReadonlySet<string>): string[] {
  const positive = text.split(/\b(?:not|excluding|except)\b/i)[0];
  const afterIn = positive.match(/\b(?:in|from)\s+(.+)$/i)?.[1] ?? "";
  return subjectCodes(afterIn.split(/\bat\s+the\b/i)[0], knownSubjects);
}

function parseDisciplineLevels(text: string): number[] | undefined {
  const normalized = text.replaceAll(/[–—]/g, "-");
  const levelClause = normalized.match(/\bat\s+the\s+(.+?)\s*[- ]?levels?\b/i);
  const simpleLevelClause = normalized.match(/\bat\s+the\s+(\d000)\s*[- ]?level\b/i);
  const source = levelClause?.[1] ?? simpleLevelClause?.[1];
  if (!source) return undefined;
  const numbers = Array.from(source.matchAll(/\b(\d000)\b/g), (match) =>
    Number.parseInt(match[1], 10),
  );
  if (numbers.length === 0) return undefined;
  if (/or\s+above|or\s+higher/i.test(normalized)) {
    const start = Math.min(...numbers);
    const levels: number[] = [];
    for (let level = start; level <= 4000; level += 1000) levels.push(level);
    return levels;
  }
  return Array.from(new Set(numbers)).sort((a, b) => a - b);
}

function cleanRequirementTitle(text: string): string {
  return normalizeText(text).replace(/\s+\.$/, ".");
}

/** Credits stated in prose; list numbers and course levels don't count. */
function parseStatedCredits(text: string): number | undefined {
  const match = text.match(/(\d+(?:\.\d+)?)\s*(?:course\s+)?credits?\b/i);
  return match ? Number.parseFloat(match[1]) : undefined;
}

function parseProgramRequirementCommentWithStatus(
  text: string,
  credits?: number,
  knownSubjects?: ReadonlySet<string>,
): RequirementParse {
  const title = cleanRequirementTitle(text);
  const effectiveCredits = credits ?? parseStatedCredits(title);
  const excluded = subjectCodes(title.match(EXCLUDED_SUBJECTS)?.[1] ?? "", knownSubjects);
  const exclusions = excluded.length > 0 ? { excluded_disciplines: excluded } : {};

  if (/\bfree electives?\b/i.test(title)) {
    return {
      parsed: true,
      requirement: { type: "free_elective", title, credits: effectiveCredits, ...exclusions },
    };
  }

  const disciplines = parseDisciplines(title, knownSubjects);
  if (disciplines.length > 0) {
    const levels = parseDisciplineLevels(title);
    return {
      parsed: true,
      requirement: {
        type: "discipline_elective",
        title,
        credits: effectiveCredits,
        disciplineLevels: disciplines.map((discipline) => ({
          discipline,
          ...(levels ? { levels } : {}),
        })),
        ...exclusions,
      },
    };
  }

  if (excluded.length > 0) {
    const levels = parseDisciplineLevels(title);
    return {
      parsed: true,
      requirement: {
        type: "non_discipline_elective",
        title,
        credits: effectiveCredits,
        ...(levels ? { levels } : {}),
        ...exclusions,
      },
    };
  }

  return {
    parsed: false,
    requirement: { type: "elective", title, credits: effectiveCredits },
  };
}

export function parseProgramRequirementComment(
  text: string,
  credits?: number,
  knownSubjects?: ReadonlySet<string>,
): ProgramRequirement {
  return parseProgramRequirementCommentWithStatus(text, credits, knownSubjects).requirement;
}

function getBaseSlug(url: string): string {
  const withoutHash = url.split("#")[0] ?? url;
  const parts = withoutHash.replace(/\/+$/, "").split("/");
  return parts[parts.length - 1] ?? "program";
}

function anchorUrl(url: string, id: string): string {
  return `${url.split("#")[0]?.replace(/\/+$/, "") ?? url}/#${id}`;
}

function rowIndent($row: CheerioSelection): number {
  const style = $row.find('[style*="margin-left"]').first().attr("style") ?? "";
  const match = style.match(/margin-left:\s*(\d+)px/i);
  if (match) return Number.parseInt(match[1], 10);
  return $row.find(".commentindent").length > 0 ? 20 : 0;
}

function isCodeRow($row: CheerioSelection): boolean {
  return $row.find("td.codecol").length > 0;
}

/**
 * Whether a comment row heads a list of choices: "N credits in:" / "from:", or
 * any credit phrase ("1.0 credit from: Regional History") directly followed by
 * more deeply indented courses.
 */
function isListHeader(comment: string, coursesNestedBelow: boolean): boolean {
  if (/^(?:option|opiton)\b/i.test(comment)) return false;
  if (/\b\d+(?:\.\d+)?\s+credits?\s+(?:in|from):\s*$/i.test(comment)) return true;
  return coursesNestedBelow && /\d\s+credits?\b[^()]*?(?:\b(?:in|from|of)\b|:)/i.test(comment);
}

/** The course(s) of one table row, outside a list: every `&` part is required. */
function rowRequirements(
  parts: ReturnType<typeof parseCodeCell>,
  rowFields: Partial<ProgramRequirement>,
): ProgramRequirement[] {
  return parts.map((alternatives) => {
    const courses: ProgramRequirement[] = alternatives.map((course) => ({
      ...rowFields,
      type: "course",
      code: course.code,
      credits: course.credits ?? rowFields.credits,
    }));
    if (courses.length === 1) return courses[0];
    const { indented, credits } = courses[0];
    return {
      type: "or_group",
      title: "or",
      credits,
      ...(indented ? { indented } : {}),
      options: courses,
    };
  });
}

/** Folds an "or X" row into the requirement(s) of the row(s) above it. */
function orRequirement(
  previous: ProgramRequirement[],
  alternatives: ProgramRequirement[],
): ProgramRequirement {
  const [first] = previous;
  if (previous.length === 1 && first.type === "or_group") {
    return { ...first, options: [...(first.options ?? []), ...alternatives] };
  }
  const credits = previous.reduce((sum, r) => sum + (r.credits ?? 0), 0);
  return {
    type: "or_group",
    title: "or",
    ...(credits ? { credits } : {}),
    ...(first.indented ? { indented: true } : {}),
    options: [previous.length === 1 ? first : { type: "and", options: previous }, ...alternatives],
  };
}

function parseProgramTable(
  $: cheerio.CheerioAPI,
  table: CheerioNode,
  unparsed: string[],
  stats: ParseProgramPageStats,
  knownSubjects?: ReadonlySet<string>,
): ProgramRequirement[] {
  const flat: ProgramRequirement[] = [];
  let currentGroup: ProgramRequirement | undefined;
  let groupIndent = 0;
  // How many trailing entries of `flat` came from the last course row(s).
  let lastCourses = 0;

  const rows = $(table)
    .find("tr")
    .toArray()
    .map((row) => $(row))
    .filter(
      ($row) => !($row.attr("class") ?? "").includes("listsum") && normalizeText($row.text()),
    );

  const pushRequirement = (requirement: ProgramRequirement, indent: number): void => {
    lastCourses = 0;
    if (indent > groupIndent && currentGroup?.options) {
      currentGroup.options.push(requirement);
      return;
    }
    currentGroup = undefined;
    flat.push(requirement);
  };

  for (const [index, $row] of rows.entries()) {
    const text = normalizeText($row.text());
    const indent = rowIndent($row);
    const isIndented = indent > 0;
    const indentFields = isIndented ? { indented: true } : {};
    const isAreaHeader = ($row.attr("class") ?? "").includes("areaheader");
    const hours = normalizeText($row.find("td.hourscol").first().text());
    const credits = parseCredits(hours);
    const rawComment = normalizeText($row.find(".courselistcomment").first().text());
    // "& PHYS 1002 [0.5]" / "or IPAF 2000 [0.5]" rows are courses styled as comments.
    const isCourseComment = /^(?:&|or)\s+[A-Z]{3,4}\s*\d{4}[A-Z]?\s+\[/.test(rawComment);
    const comment = isCourseComment ? "" : rawComment;

    stats.totalRequirements++;

    const next = rows[index + 1];
    const nested = !!next && isCodeRow(next) && rowIndent(next) > indent;
    // A header nested in an open list stays part of it unless it says "in:".
    const startsList =
      comment && isListHeader(comment, nested && !(currentGroup && indent > groupIndent));

    if (startsList) {
      currentGroup = {
        type: "group",
        title: comment,
        credits: credits ?? parseStatedCredits(comment),
        options: [],
      };
      groupIndent = indent;
      lastCourses = 0;
      flat.push(currentGroup);
      stats.parsedRequirements++;
      continue;
    }

    if (isAreaHeader) {
      currentGroup = undefined;
      lastCourses = 0;
      flat.push({ type: "section", title: comment || text });
      stats.parsedRequirements++;
      continue;
    }

    if (!comment) {
      const codeText = isCourseComment
        ? rawComment
        : normalizeText($row.find("td.codecol").first().text());
      const parts = parseCodeCell(codeText);
      if (parts.length > 0) {
        stats.parsedRequirements++;
        const title = normalizeText($row.find("td.titlecol").first().text()) || undefined;
        const rowFields = { credits, ...(title ? { title } : {}), ...indentFields };
        const isAlternative = /^or\s/i.test(codeText);

        // Inside a "choose from" list every course is just another choice.
        if (isIndented && currentGroup?.options) {
          currentGroup.options.push(
            ...parts.flat().map((course) => ({
              ...rowFields,
              type: "course" as const,
              code: course.code,
              credits: course.credits ?? credits,
            })),
          );
          continue;
        }

        const requirements = rowRequirements(parts, rowFields);
        currentGroup = undefined;
        if (isAlternative && lastCourses > 0) {
          flat.push(orRequirement(flat.splice(-lastCourses), requirements));
          lastCourses = 1;
          continue;
        }
        flat.push(...requirements);
        lastCourses = requirements.length;
        continue;
      }
    }

    const prose = comment || text;
    const parsed = parseProgramRequirementCommentWithStatus(prose, credits, knownSubjects);
    if (parsed.parsed) {
      stats.parsedRequirements++;
    } else {
      unparsed.push(prose);
    }
    pushRequirement({ ...parsed.requirement, ...indentFields }, indent);
  }

  return processRequirements(flat);
}

/** Besides anchored h3s, any heading that states "(N.N credits)" is a program. */
function isProgramHeading($heading: CheerioSelection): boolean {
  return (
    ($heading.is("h3") && !!$heading.attr("id")) ||
    /\(\s*\d+(?:\.\d+)?\s+credits?\s*\)/i.test(normalizeText($heading.text()))
  );
}

export function parseProgramPage(
  html: string,
  url: string,
  knownSubjects?: ReadonlySet<string>,
): ParseProgramPageResult {
  const $ = cheerio.load(html);
  const programs: Program[] = [];
  const unparsed: string[] = [];
  const stats: ParseProgramPageStats = { totalRequirements: 0, parsedRequirements: 0 };
  const baseSlug = getBaseSlug(url);
  const headings = $("h2, h3, h4, h5, h6").filter((_, el) => isProgramHeading($(el)));

  headings.each((_, heading) => {
    const title = normalizeText($(heading).text());
    // A few minors have no anchor; derive one from the title.
    const id =
      $(heading).attr("id") ?? title.replace(/\s*\([^)]*\)$/, "").replaceAll(/[^A-Za-z0-9]+/g, "_");
    const tables = $(heading).nextUntil(headings, "table.sc_courselist").toArray();
    if (tables.length === 0) return;

    const requirements = tables.flatMap((table) =>
      parseProgramTable($, table, unparsed, stats, knownSubjects),
    );
    if (requirements.length === 0) return;

    programs.push({
      title,
      url: anchorUrl(url, id),
      slug: `${baseSlug}#${id}`,
      requirements,
    });
  });

  return { programs, unparsed: Array.from(new Set(unparsed)), stats };
}
