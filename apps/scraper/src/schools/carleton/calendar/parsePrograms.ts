import * as cheerio from "cheerio";
import { processRequirements } from "../../../catalogue/requirements.ts";
import type { Program, ProgramRequirement } from "../../../catalogue/schema.ts";
import { normalizeWhitespace } from "../../../shared/text.ts";
import { isListHeading, isListName, namedBy, readPageLists } from "./programLists.ts";
import type { PageLists } from "./programLists.ts";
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
  const text = normalizeWhitespace($heading.text());
  // "Minor in Medieval and Early Modern Studies (4.0 credits)" is a paragraph in red.
  if ($heading.is("p")) return /^Minor in [^.:]+\(\d+\.\d+ credits\)$/.test(text);
  return ($heading.is("h3") && !!$heading.attr("id")) || STATED_CREDITS.test(text);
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

/** "Notes" and "Notes for programs in History and Theory of Architecture" */
const NOTES = /^\W*notes?\b/i;

/** Everything between a program's heading and the next one, in the order of the page. */
function findPrograms($: cheerio.CheerioAPI): Found[] {
  const programs: Found[] = [];
  let heading = "";
  let lead = "";
  /** Old pages have no tabs, and the regulations in the other tabs are not programs. */
  const root = $($("#textcontainer").length > 0 ? "#textcontainer" : "body");
  root.find("h2, h3, h4, h5, h6, p, li, table.sc_courselist").each((_, element) => {
    const $element = $(element);
    const text = cleanText($element.text());
    const program = programs.at(-1);
    if (
      element.tagName.startsWith("h") ||
      (element.tagName === "p" && isProgramHeading($element))
    ) {
      heading = lead = "";
      if (!isProgramHeading($element)) {
        heading = NOTES.test(text) ? "" : text;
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
    } else if (element.tagName === "p" && isListHeading(text)) {
      heading = text;
    } else if (!heading) {
      lead = element.tagName === "p" && LEADS.test(text) ? text : "";
      addNote(program.notes, text, element.tagName === "li");
    }
  });
  return programs;
}

const TELLS_STUDENT =
  /\b(?:must|may|required?|cannot|should|only|not|cgpa|count|grade|exception|other than|maximum|replaced?|substitut\w+|preclu\w+)\b/i;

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

/** "The same as those listed under the B.Econ. Combined Honours, above." */
const SAME_AS = /\b(?:same as those (?:listed under|for) the|must complete the) ([^,]+? Honours)\b/;

/** The program whose rows a program without a table says it shares. */
function sameAs(found: Found, all: Found[]): Found | undefined {
  if (found.tables.length > 0) return undefined;
  const name = found.notes.map((text) => SAME_AS.exec(text)?.[1]).find(Boolean);
  if (!name) return undefined;
  const lettersOf = (text: string) => text.replace(STATED_CREDITS, "").replaceAll(/[^A-Za-z]/g, "");
  const isWhole = ({ title }: Found) => lettersOf(title) === lettersOf(name);
  const ending = all.filter(({ title }) => lettersOf(title).endsWith(lettersOf(name)));
  const other = all.find(isWhole) ?? (ending.length === 1 ? ending[0] : undefined);
  return other?.tables.length ? other : undefined;
}

export function parseProgramPage(
  html: string,
  url: string,
  knownSubjects?: ReadonlySet<string>,
): ParseProgramPageResult {
  const $ = cheerio.load(html);
  const unparsed = new Set<string>();
  const baseSlug = getBaseSlug(url);
  const page = readPageLists($, isProgramHeading);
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
    const same = sameAs(found, all);
    const next = all.slice(i).find((other) => other.tables.length > 0);
    const isShared = next?.tables[0].rows.some(({ prose }) => NAMES_STREAM.test(prose));
    const other = same ?? (isShared ? next : undefined);
    const source = other
      ? { ...other, title: found.title, notes: same ? found.notes : other.notes }
      : found;
    const requirements = readTables(source, replaceItems(found, all.slice(0, i)), read, page);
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

/** "Core BCS Courses - 10.0 credits" */
const SIZED = /[-–] \d+\.\d credits?$/;

/** Whether a table asks for something, and is not a list or a remark. */
const isMain = ({ rows, total }: Table) =>
  total !== undefined ||
  SIZED.test(rows[0].prose) ||
  rows.some((row) => itemNumber(row) !== undefined);

function readTables(
  { title, tables, notes }: Found,
  replaced: Row[] | undefined,
  read: (rows: Row[]) => ProgramRequirement[],
  page: PageLists,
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
    } else if (!table.heading && !isListName(table.rows[0].prose)) {
      // Those with a heading or a name are lists, which the rows have to name.
      others.push(noteOf("", table.rows));
    }
  }
  if (requirements.length === 0) return [];
  const told = [...said].filter((text) => TELLS_STUDENT.test(text) && !REPLACES.test(text));
  others.push(...told.map(note), ...namedBy({ title, rules: requirements }, page));
  // Without a heading, what comes after the last item would be read as a part of it.
  const isHeaded = requirements.some((rule) => rule.type === "and");
  if (others.length === 0 || isHeaded) return [...requirements, ...others];
  return [{ type: "and", title: "Requirements", options: requirements }, ...others];
}
