/**
 * Reads what a page prints apart from its programs and their rows name:
 * "Approved Archaeology Electives" at the end, "Course Categories" at the top,
 * and the "Science Continuation Courses" of the regulations.
 */

import type * as cheerio from "cheerio";
import type { ProgramRequirement } from "../../../catalogue/schema.ts";
import type { Row } from "./programRows.ts";
import { cleanText, itemNumber, readRows, readTotal } from "./programRows.ts";
import { note } from "./programTree.ts";

type Rule = ProgramRequirement;
type Selection = ReturnType<cheerio.CheerioAPI>;

export interface PageLists {
  /** Each a rule "List: Approved Archaeology Electives", which the reader of rules knows. */
  lists: { rule: Rule; said: string }[];
  /** "Language Requirement", which the programs only say must be met. */
  requirements: { name: string; text: string }[];
}

/** "Course Categories for B.Sc. Programs" is the heading of several lists. */
const GENERIC = /\bcourse categories\b|^program requirements|^prohibited and restricted/i;
/** A row or paragraph that names the list under it. */
const LIST_NAME =
  /\b(?:electives?|courses|sequence|courses outside .*)$|^approved courses in\b[^.]*$/i;
export const isListName = (text: string) => text.length < 130 && LIST_NAME.test(bare(text));
/** "Approved Courses in European, Russian, and Eurasian Studies", in a paragraph of its own */
export const isListHeading = (text: string) => /^approved\b/i.test(text) && isListName(text);
const bare = (text: string) => text.replace(/\s*\([^)]*\)$/, "");
/** "The following courses constitute the 2000-level Honours Sequence: …" */
const INTRO = /^The following courses constitute the ([^.:]+)[.:].*/i;
/** "The International Experience Requirement" */
const REQUIREMENT = /\brequirement\b/i;

interface Section {
  name: string;
  rules: Rule[];
  /** "at the 2000 level or above", said of the whole list. */
  levels: string;
  /** What is said above the courses, such as in which degree they are prohibited. */
  said: string;
}

export function readPageLists(
  $: cheerio.CheerioAPI,
  isProgram: ($heading: Selection) => boolean,
): PageLists {
  const sections = new Map<string, Section>();
  const requirements: PageLists["requirements"] = [];
  for (const root of $("#textcontainer, [id^=regulations][id$=textcontainer]").toArray()) {
    /** The headings that hold for what follows, by their level. */
    let headings: { level: number; text: string }[] = [];
    let isInProgram = false;
    $(root)
      .find("h2, h3, h4, h5, h6, p, li, table.sc_courselist")
      .each((_, element) => {
        const text = cleanText($(element).text());
        const isHeading = element.tagName.startsWith("h") || isProgram($(element));
        const isName = element.tagName === "p" && isListHeading(text);
        if (isHeading || isName) {
          const level = isName ? 7 : Number(element.tagName[1]) || 3;
          isInProgram = isHeading ? isProgram($(element)) : isInProgram;
          headings = isInProgram && isHeading ? [] : headings.filter((h) => h.level < level);
          if (!isInProgram || !isHeading) headings.push({ level, text });
          return;
        }
        const isTable = element.tagName === "table";
        if ((headings.length === 0 && !isTable) || $(element).parents("table, li").length > 0)
          return;
        const heading = headings.at(-1)?.text ?? "";
        if (!isTable) {
          const required = headings.findLast((h) => REQUIREMENT.test(h.text))?.text;
          if (required === heading) addText(requirements, heading, text);
          else if (required && !requirements.at(-1)?.text.includes(heading)) {
            // Of what is under "1. By course work" the first sentence is enough.
            addText(requirements, required, `${heading}: ${text.split(/(?<=\.) /)[0]}`);
          } else if (/^all courses offered by\b/i.test(text)) {
            const section = open(sections, heading);
            if (section.rules.length === 0) section.rules.push(...inWords([text], ""));
          } else if (/^prohibited courses$/i.test(heading)) {
            open(sections, heading).said += ` ${text}`;
          }
          return;
        }
        const rows = readRows($, element);
        const isAsking = readTotal($, element) !== undefined || rows.some((r) => itemNumber(r));
        // "Digital Humanities Electives" is the first row of a table right under the program's.
        const isNamed = !!heading || (rows.length > 0 && isListName(rows[0].prose));
        if (!isAsking && isNamed)
          addTable(
            sections,
            headings.map((h) => h.text),
            rows,
          );
      });
  }
  const isFull = (rule: Rule) => !rule.options || rule.options.length > 0;
  const lists = [...sections.values()]
    .map((section) => ({ ...section, rules: section.rules.filter(isFull) }))
    // "1. By course work" is a way to meet the language requirement.
    .filter(({ name, rules }) => rules.length > 0 && !/^\d+\. /.test(name));
  return {
    lists: lists.map(({ name, rules, said }) => ({
      rule: { type: "and", title: `List: ${name}`, options: rules },
      said,
    })),
    requirements,
  };
}

/** The first list of a name counts: a page can have the regulations of two degrees. */
function open(sections: Map<string, Section>, title: string): Section {
  // "Computer Science (COMP)" tells which courses count as COMP.
  const name = /\([A-Z]{4}\)$/.test(title) ? title : bare(title);
  const section = sections.get(name.toLowerCase()) ?? { name, rules: [], levels: "", said: "" };
  sections.set(name.toLowerCase(), section);
  return section;
}

function addText(requirements: PageLists["requirements"], name: string, text: string) {
  const known = requirements.find((requirement) => requirement.name === name);
  if (known) known.text += ` ${text}`;
  else if (text) requirements.push({ name, text });
}

/** One list, with the headings in it as its parts, or several when its heading is for all of them. */
function addTable(sections: Map<string, Section>, headings: string[], rows: Row[]) {
  // "Approved Environmental Studies Electives", with "Biology" as a heading under it
  const outer = headings.find((text) => /\belectives?$/i.test(text)) ?? headings.at(-1) ?? "";
  const isGeneric = !outer || GENERIC.test(outer);
  let section = isGeneric ? undefined : open(sections, outer);
  if (section && section.rules.length > 0 && outer === headings.at(-1)) {
    // The list of the same name, in the regulations of another degree
    return;
  }
  let part: Rule[] | undefined =
    section && outer !== headings.at(-1) ? startPart(section, headings.at(-1)!) : undefined;
  // "Course Categories for Music Programs": "Theory and Composition", "Performance"
  const areAllLists = isGeneric && !isListName(rows[0]?.prose ?? "");
  for (let i = 0; i < rows.length; i++) {
    const { courses } = rows[i];
    const prose = rows[i].prose.replace(INTRO, "$1");
    // The first row is the name of the list when the heading is "Experimental Science Requirement".
    const isName = isListName(prose) || (areAllLists && rows[i + 1]?.courses.length > 0);
    const isNext = !!prose && (isGeneric || !section || i === 0) && isName;
    if (isNext) {
      section = open(sections, sentenceCase(prose));
      // The same list again, in the regulations of another degree
      if (section.rules.length > 0) return;
      part = undefined;
    } else if (section && courses.length > 0) {
      (part ?? section.rules).push(...coursesOf(rows[i]));
    } else if (section && /\bexcept for the following\b/i.test(prose)) {
      const refused = rows.slice(i + 1).findIndex((row) => row.prose && isListName(row.prose));
      const end = refused < 0 ? rows.length : i + 1 + refused;
      const codes = rows
        .slice(i + 1, end)
        .flatMap(coursesOf)
        .map((rule) => rule.code);
      const [first] = prose.split(/ (?:are acceptable|except for)\b/i);
      section.rules.push({ type: "elective", title: `${first} except ${codes.join(", ")}` });
      i = end - 1;
    } else if (section && isPartName(prose)) {
      part = startPart(section, prose);
    } else if (section) {
      section.levels ||= /\bat the \d000(?:-\d000)? level(?: or above)?/i.exec(prose)?.[0] ?? "";
      // "GERM, ITAL… at the 3000- or 4000-level or courses from the list below:"
      const [said] = prose.split(/ or courses from the list below:$/i);
      if (said.endsWith(":")) section.said += ` ${said}`;
      else (part ?? section.rules).push(...inWords([said], section.levels));
    }
  }
}

/** "Modern History", but not "BIOL (Biology) except BIOL 4810" or "All courses in…". */
const isPartName = (prose: string) =>
  prose.length < 80 &&
  !/[.;:,]$|\ball\b|\bsee list\b|\b\d{4}\b(?!-level)|^engineering\b/i.test(prose) &&
  !/^[A-Z]{3,4}\b(?!-| \d000| [A-Z\d])/.test(prose);

function startPart(section: Section, title: string): Rule[] {
  const options: Rule[] = [];
  section.rules.push({ type: "and", title, options });
  return options;
}

const sentenceCase = (text: string) =>
  text === text.toUpperCase()
    ? text.replaceAll(/\p{L}+/gu, (word) =>
        /^(?:OR|AND)$/.test(word)
          ? word.toLowerCase()
          : // "CCJ" stays as it is.
            word[0] + (/[AEIOU]/.test(word) ? word.slice(1).toLowerCase() : word.slice(1)),
      )
    : text;

const coursesOf = ({ courses }: Row): Rule[] =>
  courses.flat().map(({ code, credits }) => ({
    type: "course",
    code,
    ...(credits !== undefined && { credits }),
  }));

/** "ISAP 1000 may be used as an Approved Course…" */
const ALSO = /^([A-Z]{3,4} \d{4}) may be used as an approved course\b/i;

/** The rows that say which subjects count, each up to where it goes on about certain students. */
function inWords(texts: string[], levels: string): Rule[] {
  return texts
    .flatMap((text) => text.split(/(?<=[\p{L})\d])\.\s+(?=\p{Lu})/u))
    .flatMap((sentence, i): Rule[] => {
      const code = ALSO.exec(sentence)?.[1];
      if (code) return [{ type: "course", code }];
      // Later sentences are about some students, or give reasons.
      if (i > 0 && !/^in \w+, only courses in\b/i.test(sentence)) return [];
      const [said] = sentence.split(/,? which\b| [Aa] maximum\b| \w+(?: & \w+)? students may\b/);
      const title =
        levels && !said.includes(" level") ? said.replace(/,? except\b|$/, ` ${levels}$&`) : said;
      return title ? [{ type: "elective", title }] : [];
    });
}

/** Words that a list has in its name or not, whichever way a row puts it. */
const COMMON = /^(?:approved|courses?|electives?|categor(?:y|ies)|and|or|the|of|in|for)$/;
const wordsOf = (text: string) => text.toLowerCase().match(/[\p{L}\d][\p{L}\d'’-]*/gu) ?? [];

/** The lists and requirements of the page that a program names, in the order of the page. */
export function namedBy(program: { title: string; rules: Rule[] }, page: PageLists): Rule[] {
  const text = `${program.title} ${titlesOf(program.rules)}`;
  const named = new Set<PageLists["lists"][number]>();
  const add = (said: string) => {
    const words = new Set(wordsOf(said).flatMap((word) => [word, ...word.split("-")]));
    for (const list of page.lists) {
      const isProhibited = /prohibited courses$/i.test(list.rule.title!);
      const isMeant = isProhibited
        ? said !== text || isOfDegree(list.said, program.title)
        : isNamed(list.rule, words, said);
      if (named.has(list) || !isMeant) continue;
      if (isProhibited && !words.has("prohibited") && said !== text) continue;
      named.add(list);
      // "chosen from the Science Faculty Electives list above"
      add(titlesOf(list.rule.options ?? []));
    }
  };
  add(text);
  const required = page.requirements.filter(({ name }) => {
    const [kind] = /\b\w+(?: experience)? requirement\b/i.exec(name) ?? [];
    return !!kind && titlesOf(program.rules).toLowerCase().includes(kind.toLowerCase());
  });
  return [
    ...page.lists.filter((list) => named.has(list)).map((list) => list.rule),
    ...required.map(({ name, text }) => note(`${name}: ${text}`)),
  ];
}

const titlesOf = (rules: Rule[]): string =>
  rules
    .map((rule) => `${rule.code ? "" : (rule.title ?? "")} ${titlesOf(rule.options ?? [])}`)
    .join(" ");

/** "cannot be used for credit in the B.D.S." is for "Data Science B.D.S. Honours". */
const isOfDegree = (said: string, title: string) =>
  (said.match(/\bB\.[A-Z][\w.]*(?=[\s.,])/g) ?? []).some((degree) =>
    title.replaceAll(" ", "").includes(degree.replace(/\.$/, "")),
  );

function isNamed(list: Rule, words: Set<string>, text: string): boolean {
  const name = list.title!.replace(/^List: /, "");
  if (/^free electives?$/i.test(name)) return false;
  const own = wordsOf(name).filter((word) => !COMMON.test(word));
  const isAll = (needed: string[]) => needed.length > 0 && needed.every((word) => words.has(word));
  const isPart = (list.options ?? []).some(
    (part) => part.type === "and" && isAll(wordsOf(part.title!)) && /\bcategory\b/i.test(text),
  );
  return isAll(own) || isPart || (own.length === 0 && words.has("approved"));
}
