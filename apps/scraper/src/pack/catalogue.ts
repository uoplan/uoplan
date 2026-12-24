/** Courses, prerequisites and programs from the yearly catalogues. */

import type { ProgramRule, ProgramSummary, Requires } from "@uoplan/data/schema";
import { courseCode } from "./codes.ts";
import type { SourceCatalogue, SourceCourse, SourcePrerequisite, SourceRule } from "./source.ts";

export interface CatalogueCourse extends SourceCourse {
  /** Not in the newest catalogue any more. */
  gone: boolean;
  aliases: string[];
}

/** Every course that ever existed, each as its newest catalogue describes it. */
export function allCourses(catalogues: readonly SourceCatalogue[]): Map<string, CatalogueCourse> {
  const newest = catalogues.at(-1)!.year;
  const courses = new Map<string, CatalogueCourse>();
  for (const { year, courses: list } of catalogues) {
    for (const c of list) {
      const code = courseCode(c.code);
      const aliases = (c.aliases ?? []).map(courseCode).filter((a) => a !== code);
      courses.set(code, { ...c, code, aliases, gone: year !== newest });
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

export function requires(p: SourcePrerequisite): Requires | null {
  if (p.type === "course") return p.code ? { type: "course", code: courseCode(p.code) } : null;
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

export function programLevel(slug: string, title: string): ProgramSummary["level"] {
  return /(^|\/)grad/.test(slug) || /\b(master|doctorate|ph\.? ?d|graduate)\b/i.test(title)
    ? "graduate"
    : "undergraduate";
}

export function programKind(title: string): ProgramSummary["kind"] {
  if (/^minor\b|\bminor$/i.test(title)) return "minor";
  return /certificate|microprogram|diploma|option\b|specialization in|stream in|concentration in|^mineure/i.test(
    title,
  )
    ? "other"
    : "degree";
}
