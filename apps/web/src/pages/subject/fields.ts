import type { ProgramSummary } from "@uoplan/data/schema";
import { programTitle } from "../../app/programs.ts";

/** One way to study a field. */
export interface Way {
  slug: string;
  /** "Honours BSc", "Minor", or an option such as "Data Science Option". */
  label: string;
}

/** What can be studied in one field, such as Computer Science. */
export interface Field {
  name: string;
  /** Empty when the name is a program itself. */
  ways: Way[];
  options: Way[];
  /** The program that the name stands for, when its title has no known form. */
  slug?: string;
}

interface Parts {
  name: string;
  /** "" when the title has no known form. */
  award: string;
  option: string;
}

/** "Honours BSc", "Joint Honours BA in", "Major in", "Bachelor of Social Sciences in" */
const BEFORE =
  /^((?:Joint )?(?:Honours )?B[A-Z]\w*|(?:Joint )?(?:Honours )?Bachelor of [\w ]+?(?= in )|B\.A\. spécialisé(?: bidisciplinaire)?|(?:Advanced )?Minor|Mineure|Major|Majeure|Certificate|Microprogram)(?: in| en)? (.+)$/;

/** "B.Sc. Honours", "Bachelor of Engineering" */
const AFTER = /^(?!Bachelor|Honours)((?:[^()]|\([^()]*\))+?) (B\. ?[A-Z].*|Bachelor of .+)$/;

/** An option at the end of a name, or a second degree. */
const OPTIONS = [
  /^(.+?) and (?=B[A-Z])(.+)$/,
  /^(.+?) [-–] (.+)$/,
  /^(.+?), ([^,]+ Option)$/,
  /^(.+?):? with Concentration in (.+)$/,
  /^(.+?): Concentration in (.+)$/,
  /^(.+?) \((Bilingual Program|two years|[^()]+ Stream)\)$/,
];

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

const optionName = (option: string): string => option.replace(/^Option (.+)$/, "$1 Option");

function partsOf(title: string): Parts {
  const [, before, afterIt] = BEFORE.exec(title) ?? [];
  const [, beforeIt, after] = before ? [] : (AFTER.exec(title) ?? []);
  const full = (afterIt ?? beforeIt)?.replace(" and in ", " and ");
  if (!full) return { name: title, award: "", option: "" };
  const award = (before ?? after).replace("B. ", "B.");
  for (const [i, form] of OPTIONS.entries()) {
    const [, name, option] = form.exec(full) ?? [];
    if (name && option) {
      return {
        name: capital(name),
        award,
        option: i === 0 ? `+ ${option}` : optionName(option),
      };
    }
  }
  return { name: capital(full), award, option: "" };
}

function groupBy<T>(items: readonly T[], keyOf: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return groups;
}

const ORDER = ["degree", "minor", "other"];

/**
 * Programs by what they are about, as the catalogue has one for every option:
 * "Honours BSc Physics", "Honours BSc Physics - Photonics Option", "Minor in Physics".
 */
export function fieldsOf(programs: readonly ProgramSummary[], language: string): Field[] {
  // Some titles only differ in their credits, and some programs are listed twice.
  const unique = [...groupBy(programs, (p) => p.title).values()]
    .map(([first]) => first)
    .toSorted((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  const times = groupBy(unique, (p) => programTitle(p.title));
  const all = unique.map((program) => {
    const title = programTitle(program.title);
    const credits = times.get(title)?.length === 1 ? "" : program.title.slice(title.length);
    return { slug: program.slug, credits, ...partsOf(title) };
  });

  // "Computer Science Algorithms Stream" is a stream of "Computer Science".
  const names = new Set(all.map((p) => p.name));
  for (const program of all) {
    if (!program.name.endsWith(" Stream")) continue;
    const of = [...names].find((name) => program.name.startsWith(`${name} `));
    if (of) {
      program.option = program.name.slice(of.length + 1);
      program.name = of;
    }
  }

  // "Honours Bachelor of Human Kinetics - Education and Coaching" is an option of the first part.
  for (const program of all) {
    if (program.award || program.option) continue;
    const at = program.name.search(/ [-–] /);
    if (at < 0 || !names.has(program.name.slice(0, at))) continue;
    program.option = optionName(program.name.slice(at + 3));
    program.name = program.name.slice(0, at);
  }

  return [...groupBy(all, (p) => p.name)]
    .map(([name, own]): Field => {
      if (own.length === 1 && !own[0].award)
        return { name, ways: [], options: [], slug: own[0].slug };
      const ways = own
        .filter((p) => !p.option)
        .map(({ slug, award, credits }) => ({ slug, label: `${award || name}${credits}` }));
      const inOptions = own.filter((p) => p.option);
      const awards = new Set(inOptions.map((p) => p.award));
      // Without the degree where the only one is right above.
      const isClear = awards.size === 1 && own.some((p) => !p.option && awards.has(p.award));
      const options = inOptions.map(({ slug, award, option, credits }) => ({
        slug,
        label: `${isClear ? "" : award + (option.startsWith("+") ? " " : ", ")}${option}${credits}`,
      }));
      return ways.length > 0 ? { name, ways, options } : { name, ways: options, options: [] };
    })
    .toSorted((a, b) => a.name.localeCompare(b.name, language));
}
