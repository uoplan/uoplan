/** Courses, prerequisites and programs from the yearly catalogues. */

import type { ProgramRule, ProgramSummary, Requires } from "@uoplan/data/schema";
import { courseCode } from "./codes.ts";
import type { SourceCatalogue, SourceCourse, SourcePrerequisite, SourceRule } from "./source.ts";

export interface CatalogueCourse extends SourceCourse {
  /** Not in the newest catalogue any more. */
  gone: boolean;
  aliases: string[];
}

/** Files of old years can have the next line stuck to this one: "LecturePrerequisite: …". */
const NOT_COMPONENT = /(?<=[a-zé])(?:Pr[ée]|Exclusion|Note|Coreq|Concomitant).*$/;

/** Every course that ever existed, each as its newest catalogue describes it. */
export function allCourses(catalogues: readonly SourceCatalogue[]): Map<string, CatalogueCourse> {
  const newest = catalogues.at(-1)!.year;
  const courses = new Map<string, CatalogueCourse>();
  for (const { year, courses: list } of catalogues) {
    for (const c of list) {
      const code = courseCode(c.code);
      const aliases = (c.aliases ?? []).map(courseCode).filter((a) => a !== code);
      const component = c.component?.replace(NOT_COMPONENT, "");
      courses.set(code, { ...c, code, aliases, component, gone: year !== newest });
    }
  }
  return courses;
}

function subjects(levels: { discipline: string; levels?: number[] }[] | undefined) {
  return levels?.map((d) => ({
    subject: d.discipline,
    ...(d.levels?.length ? { levels: d.levels } : {}),
  }));
}

/** Drops keys that hold nothing, to keep files small. */
function compact<T extends object>(value: object): T {
  const kept = Object.entries(value).filter(
    ([, v]) => v !== undefined && v !== "" && !(Array.isArray(v) && v.length === 0),
  );
  return Object.fromEntries(kept) as T;
}

/** "LIN 3350 with a minimum grade of B", "ADM 2350 (B+ or higher)": passing it is not enough. */
const GRADE =
  /(?:minimum )?grade of [A-F][+-]?(?: or higher)?|note (?:minimale|de passage) de [A-F][+-]?|\b[A-F][+-]? (?:or higher|ou plus)\b/;

export function requires(p: SourcePrerequisite): Requires | null {
  if (p.type === "course") {
    if (!p.code) return null;
    const course: Requires = {
      type: "course",
      code: courseCode(p.code),
      ...(p.sameTerm && { sameTerm: true }),
    };
    const grade = p.text && GRADE.exec(p.text)?.[0];
    if (!grade) return course;
    return { type: "all", of: [course, { type: "other", text: grade, kind: "standing" }] };
  }
  if (p.type === "non_course") {
    const { text, credits, levels, programs } = p;
    if (credits === undefined) {
      const other = { type: "other", text: text ?? "", kind: p.kind, programs };
      return text ? compact<Requires>(other) : null;
    }
    return compact<Requires>({
      type: "credits",
      credits,
      courses: p.children?.flatMap((c) => (c.code ? [courseCode(c.code)] : [])),
      subjects: subjects(p.disciplineLevels ?? p.disciplines?.map((d) => ({ discipline: d }))),
      levels,
      programs,
      text,
    });
  }
  const of = (p.children ?? []).flatMap((c) => requires(c) ?? []);
  if (of.length <= 1 && !p.programs?.length) return of[0] ?? null;
  return compact<Requires>({
    type: p.type === "and_group" ? "all" : "any",
    of,
    programs: p.programs,
  });
}

export function programRule(r: SourceRule): ProgramRule {
  return compact<ProgramRule>({
    type: r.type,
    title: r.title,
    code: r.code && courseCode(r.code),
    credits: r.credits,
    subjects: subjects(r.disciplineLevels),
    levels: r.levels,
    except: r.excluded_disciplines,
    faculty: r.faculty,
    indented: r.indented || undefined,
    options: r.options?.map(programRule),
  });
}

/** What the programs of the newest catalogue say courses are worth, for those it does not describe. */
export function creditsInPrograms(catalogues: readonly SourceCatalogue[]): Map<string, number> {
  const credits = new Map<string, number>();
  const read = (rules: readonly SourceRule[]) => {
    for (const rule of rules) {
      if (rule.code && rule.credits) credits.set(courseCode(rule.code), rule.credits);
      read(rule.options ?? []);
    }
  };
  for (const program of catalogues.at(-1)!.programs) read(program.requirements);
  return credits;
}

export function programLevel(slug: string, title: string): ProgramSummary["level"] {
  return /(^|\/)grad/.test(slug) || /\b(master|doctorate|ph\.? ?d|graduate)\b/i.test(title)
    ? "graduate"
    : "undergraduate";
}

const DEGREE =
  /\b(honours|bachelor|baccalauréat|master|maîtrise|doctorate|doctorat|juris doctor|major|[BM](A|Sc|ASc|Com|Eng|Ed|HSc|SocSc|FA|Mus)|[BM]\.\w)\b/i;

export function programKind(title: string): ProgramSummary["kind"] {
  // "Bachelor of Commerce Option in Finance with Minor" is a degree.
  const isDegree = /^(?:honours )?bachelor\b|^baccalauréat\b/i.test(title);
  if (/^(advanced )?minor\b|^mineure\b/i.test(title) || (/\bminor$/i.test(title) && !isDegree)) {
    return "minor";
  }
  // "Mention : français" is noted on a degree.
  if (/^mention\b|\binternship program\b/i.test(title)) return "other";
  if (/certificate?\b|microprogram|diploma/i.test(title)) return "other";
  // "Honours BSc Biology, Physiology Option" is a degree, "Option in Physiology" goes with one.
  if (DEGREE.test(title)) return "degree";
  return /option\b|specialization in|stream in|concentration in/i.test(title) ? "other" : "degree";
}
