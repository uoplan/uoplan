import * as cheerio from "cheerio";
import { processRequirements } from "../../../catalogue/requirements.ts";
import type { Program, ProgramRequirement } from "../../../catalogue/schema.ts";
import { normalizeWhitespace } from "../../../shared/text.ts";
import type { Row } from "./programRows.ts";
import { cleanText, itemNumber, readRows, readTotal } from "./programRows.ts";
import { NOTE, note, noteOf, readTree } from "./programTree.ts";

type CheerioSelection = ReturnType<cheerio.CheerioAPI>;

export type ParseProgramPageResult = {
  programs: Program[];
  /** Rules that were kept only as text. */
  unparsed: string[];
};

function getBaseSlug(url: string): string {
  const withoutHash = url.split("#")[0] ?? url;
  const parts = withoutHash.replace(/\/+$/, "").split("/");
  return parts[parts.length - 1] ?? "program";
}

function anchorUrl(url: string, id: string): string {
  return `${url.split("#")[0]?.replace(/\/+$/, "") ?? url}/#${id}`;
}

const STATED_CREDITS = /\(\s*(\d+(?:\.\d+)?)\s+credits?\s*\)/i;

/** Besides anchored h3s, any heading that states "(N.N credits)" is a program. */
function isProgramHeading($heading: CheerioSelection): boolean {
  return (
    ($heading.is("h3") && !!$heading.attr("id")) ||
    STATED_CREDITS.test(normalizeWhitespace($heading.text()))
  );
}

/** One table of a program, with what is said right above it. */
interface Table {
  /** The heading above it, when it is not the program's. */
  heading: string;
  /** The sentence above it that is about it. */
  lead: string;
  rows: Row[];
  total?: number;
}

interface Found {
  id: string;
  title: string;
  tables: Table[];
  notes: string[];
}

/** "… may replace them with:", "Note that the following courses have minimum grades. …" */
const LEADS = /:$|^note that the following courses\b/i;

/** Everything between a program's heading and the next one, in the order of the page. */
function findPrograms($: cheerio.CheerioAPI): Found[] {
  const programs: Found[] = [];
  let heading = "";
  let lead = "";
  $("h2, h3, h4, h5, h6, p, li, table.sc_courselist").each((_, element) => {
    const $element = $(element);
    const text = cleanText($element.text());
    const program = programs.at(-1);
    if (element.tagName.startsWith("h")) {
      heading = lead = "";
      if (!isProgramHeading($element)) {
        heading = text;
        return;
      }
      // A few minors have no anchor; derive one from the title.
      const id =
        $element.attr("id") ?? text.replace(/\s*\([^)]*\)$/, "").replaceAll(/[^A-Za-z0-9]+/g, "_");
      programs.push({ id, title: text, tables: [], notes: [] });
    } else if (!program || $element.parents("table, li").length > 0) {
      return;
    } else if (element.tagName === "table") {
      const rows = readRows($, element);
      if (rows.length > 0) {
        program.tables.push({ heading, lead, rows, total: readTotal($, element) });
      }
      lead = "";
    } else if (!heading) {
      lead = element.tagName === "p" && LEADS.test(text) ? text : "";
      addNote(program.notes, text, element.tagName === "li");
    }
  });
  return programs;
}

const TELLS_STUDENT = /\b(?:must|may|required?|cannot|only|not|cgpa|count|grade)\b/i;

/** Joins "Only students in these programs may take it:" with the points under it. */
function addNote(notes: string[], text: string, isPoint: boolean) {
  const last = notes.at(-1);
  const isList = isPoint && last && /:$|;/.test(last) && !/^notes?\s*:?$/i.test(last);
  if (isList) notes[notes.length - 1] += last.endsWith(":") ? ` ${text}` : `; ${text}`;
  else if (text) notes.push(text);
}

/** "Items 3, 4, 5 and 6 in the Mathematics degree requirements are replaced by:" */
const REPLACES = /^Items? ([\d, and]+) in the (.+?) degree requirements are replaced by/;

/** The rows of the program before it, with some of its items replaced. */
function replaceItems(found: Found, before: Found[]): Row[] | undefined {
  const [, numbers, name] = found.notes.map((n) => REPLACES.exec(n)).find(Boolean) ?? [];
  const credits = STATED_CREDITS.exec(found.title)?.[1];
  const base = before.findLast(
    ({ title }) => title.startsWith(name) && STATED_CREDITS.exec(title)?.[1] === credits,
  );
  if (!numbers || !base) return undefined;
  const replaced = numbers.match(/\d+/g)!.map(Number);
  let current: number | undefined;
  return base.tables[0].rows.flatMap((row) => {
    const number = itemNumber(row);
    if (number !== undefined || row.isHeading) current = number;
    if (number === replaced[0]) return found.tables[0].rows;
    return current && replaced.includes(current) ? [] : [row];
  });
}

export function parseProgramPage(
  html: string,
  url: string,
  knownSubjects?: ReadonlySet<string>,
): ParseProgramPageResult {
  const $ = cheerio.load(html);
  const unparsed = new Set<string>();
  const baseSlug = getBaseSlug(url);
  const programs = findPrograms($).map((found, i, all): Program => {
    const read = (rows: Row[]) =>
      processRequirements(
        readTree(rows, {
          title: found.title,
          knownSubjects,
          onUnread: (text) => unparsed.add(text),
        }),
      );
    // Programs one after the other can share the table of the last one.
    const next = all.slice(i).find((other) => other.tables.length > 0);
    const isShared = next?.tables[0].rows.some(({ prose }) => NAMES_STREAM.test(prose));
    const source = next && isShared ? { ...next, title: found.title } : found;
    const requirements = readTables(source, replaceItems(found, all.slice(0, i)), read);
    return {
      title: found.title,
      url: anchorUrl(url, found.id),
      slug: `${baseSlug}#${found.id}`,
      requirements,
    };
  });
  return {
    programs: programs.filter((program) => program.requirements.length > 0),
    unparsed: Array.from(unparsed),
  };
}

const NAMES_STREAM = /^for the policy stream/i;

/** Whether a table asks for something, and is not a list or a remark. */
const isMain = ({ rows, total }: Table) =>
  total !== undefined || rows.some((row) => itemNumber(row) !== undefined);

/** The courses of a list and its headings. Those with no credits are work terms. */
function onlyCourses(rules: ProgramRequirement[]): ProgramRequirement[] {
  return rules.flatMap((rule) => {
    if (rule.code) return rule.credits === 0 ? [] : [rule];
    const options = onlyCourses(rule.options ?? []);
    return options.length > 0 ? [{ ...rule, options }] : [];
  });
}

function readTables(
  { title, tables, notes }: Found,
  replaced: Row[] | undefined,
  read: (rows: Row[]) => ProgramRequirement[],
): ProgramRequirement[] {
  const credits = Number(STATED_CREDITS.exec(title)?.[1]);
  const wholes = tables.filter((table) => table.total === credits);
  const requirements: ProgramRequirement[] = [];
  /** Lists and notes, which come last. */
  const others: ProgramRequirement[] = [];
  const said = new Set(notes);
  let rest = tables;
  if (replaced) {
    requirements.push(...read(replaced));
    rest = tables.slice(1);
  } else if (wholes.length > 1) {
    // "Normal Pattern" and "Honours Research Project Pattern"
    const options = wholes.map(({ heading, rows }): ProgramRequirement => ({
      type: "and",
      title: heading,
      options: read(rows),
    }));
    requirements.push({ type: "or_group", title: "or", credits, options });
    rest = tables.filter((table) => !wholes.includes(table));
  }
  for (const table of rest) {
    const isFirst = requirements.length === 0;
    const isNote = NOTE.test(table.lead || table.rows[0].prose);
    if ((table.lead && !isFirst) || (isNote && !isMain(table))) {
      // Also "may replace Credits Included in the Major CGPA with:", which has items.
      said.delete(table.lead);
      others.push(noteOf(table.lead, table.rows));
    } else if (isFirst || isMain(table)) {
      requirements.push(...read(table.rows));
    } else if (credits > 0) {
      // Without stated credits the reader would count the lists too.
      // "Course Categories": only the courses can count for something.
      const options = onlyCourses(read(table.rows));
      if (options.length > 0) others.push({ type: "and", title: table.heading, options });
    }
  }
  if (requirements.length === 0) return [];
  const told = [...said].filter((text) => TELLS_STUDENT.test(text) && !REPLACES.test(text));
  others.push(...told.map(note));
  // Without a heading, what comes after the last item would be read as a part of it.
  const isHeaded = requirements.some((rule) => rule.type === "and");
  if (others.length === 0 || isHeaded) return [...requirements, ...others];
  return [{ type: "and", title: "Requirements", options: requirements }, ...others];
}
