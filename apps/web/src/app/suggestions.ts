/** Courses to propose: those the degree still needs, or well-known ones. */

import type { Course, SchoolData } from "@uoplan/data";
import { planOf } from "@uoplan/planner";
import type { PlannerState } from "@uoplan/planner";
import { isOffered, popularCourses, taughtIn } from "./courses.ts";
import { loadData, school, useLoaded } from "./data.ts";
import { planner, usePlan, usePlanner } from "./planner.ts";
import { studiedCourses } from "./studied.ts";
import { useLanguage } from "./text.ts";
import type { Language } from "./text.ts";
import { useKept } from "./useKept.ts";

interface Suggestions {
  /** `undefined` while loading. */
  list: Course[] | undefined;
  forDegree: boolean;
}

const COUNT = 6;

/** What was worked out last, for a list that comes back with nothing changed. */
let latest: { key: string; value: Suggestions } | undefined;

/** Only what changes the suggestions, so that they are not worked out more often. */
const keyOfPlans = ({ plans, degree }: PlannerState): string =>
  JSON.stringify([degree, Object.values(plans).map((plan) => plan.courses)]);

export function useSuggestions(): Suggestions {
  const { courses } = usePlan();
  const term = usePlanner((s) => s.term);
  const { never, language } = usePlanner((s) => s.preferences);
  const reader = useLanguage();
  const plans = usePlanner(keyOfPlans);
  const key = [term, never, language, reader, plans].join("|");
  const { value, failed } = useLoaded(key, async (data) => {
    if (latest?.key !== key) latest = { key, value: await suggest(data, reader) };
    return latest.value;
  });
  const shown = useKept(value ?? (latest?.key === key ? latest.value : undefined));
  const hasDegree = usePlanner((s) => s.degree !== null);
  if (failed && !shown) return { list: [], forDegree: false };
  return {
    list: shown?.list?.filter((c) => isOffered(c, term) && !courses.includes(c.code)),
    forDegree: shown?.forDegree ?? hasDegree,
  };
}

let addedAt = -Infinity;

/** The list moves up at once, so a double click would also take the one that comes after. */
export function addSuggested({ code }: Course): void {
  if (performance.now() - addedAt < 400) return;
  addedAt = performance.now();
  void planner.add(code);
}

async function suggest(data: SchoolData, reader: Language): Promise<Suggestions> {
  const state = planner.store.getState();
  const { term, degree, preferences } = state;
  if (degree) {
    const { neededCourses } = await import("./degree.ts");
    const list = await fitting(await neededCourses(data, { ...state, degree }, reader));
    if (list.length > 0) return { list, forDegree: true };
  }
  const known = studiedCourses(state).map((c) => c.code);
  const never = [...preferences.never, ...known];
  const list = popularCourses(data, term, planner.plan.courses, { ...preferences, never }, reader);
  return { list, forDegree: false };
}

/** Those that fit around the current classes. */
async function fitting(courses: Course[]): Promise<Course[]> {
  if (planner.plan.courses.length === 0) return courses.slice(0, COUNT);
  const found = await planner.fitting(
    courses.map((c) => c.code),
    { limit: COUNT },
  );
  const codes = new Set(found.map((f) => f.course));
  return courses.filter((c) => codes.has(c.code));
}

/** Adds a well-liked course that fits. Returns its code, or null when none does. */
export async function pickElective(): Promise<string | null> {
  const data = await loadData();
  return planner.addFirstFitting(await electives(data, planner.store.getState()));
}

/** Courses a term has when a student takes no more and no fewer than most. */
const FULL_TERM = 5;

/** Whether one more course would still not be more than a full term. */
export const hasRoom = (credits: number): boolean =>
  credits + school.courseCredits <= school.courseCredits * FULL_TERM;

/**
 * Fills the term with what the degree still needs, and with electives once it needs
 * nothing else. Returns the courses added.
 */
export async function fillTerm(): Promise<string[]> {
  const [data, { neededCourses }] = await Promise.all([loadData(), import("./degree.ts")]);
  const state = planner.store.getState();
  const { term, degree } = state;
  if (!term || !degree) return [];
  return planner.fill(async (courses) => {
    const credits = courses.reduce((sum, code) => sum + (data.course(code)?.credits ?? 0), 0);
    if (!hasRoom(credits)) return [];
    // As if those chosen so far were in the timetable, so that no requirement is met twice.
    const plans = { ...state.plans, [term]: { ...planner.plan, courses } };
    const then = { ...state, degree, plans };
    const needed = await neededCourses(data, then, useLanguage.getState());
    return [...needed, ...(await electives(data, then))]
      .filter((c) => c.credits > 0)
      .map((c) => c.code);
  });
}

/** Well-liked first-year and second-year courses, those that count for the degree if any do. */
async function electives(data: SchoolData, state: PlannerState): Promise<Course[]> {
  const { term, preferences, degree } = state;
  const { courses } = planOf(state);
  const wanted = preferences.language ?? useLanguage.getState();
  const mine = new Set(courses.map((code) => code.split(" ")[0]));
  const counts =
    degree && (await (await import("./degree.ts")).electiveTest(data, { ...state, degree }));
  const liked = [...data.courses.values()]
    .filter(
      (c) =>
        isOffered(c, term) &&
        /^[12]/.test(c.number) &&
        !mine.has(c.subject) &&
        !courses.includes(c.code) &&
        !preferences.never.includes(c.code) &&
        (taughtIn(c) ?? wanted) === wanted &&
        c.credits > 0,
    )
    .sort((a, b) => b.average + b.survey - (a.average + a.survey));
  // When the degree has room for electives, only courses that would count.
  const useful = counts ? liked.filter(counts) : [];
  return (
    (useful.length > 0 ? useful : liked)
      .slice(0, 80)
      // Another order each time, so that undoing and asking again gives a new one.
      .map((course) => ({ course, at: Math.random() }))
      .sort((a, b) => a.at - b.at)
      .map(({ course }) => course)
  );
}
