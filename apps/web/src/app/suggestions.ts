/** Courses to propose: those the degree still needs, or well-known ones. */

import type { Course } from "@uoplan/data";
import { popularCourses } from "./courses.ts";
import { loadData, useLoaded } from "./data.ts";
import { planner, usePlan, usePlanner } from "./planner.ts";
import { useLanguage } from "./text.ts";

/** `list` is `undefined` while loading. */
export function useSuggestions(): { list: Course[] | undefined; forDegree: boolean } {
  const { courses } = usePlan();
  const term = usePlanner((s) => s.term);
  const preferences = usePlanner((s) => s.preferences);
  const language = useLanguage();
  const key = [term, courses, preferences.never, preferences.language, language].join("|");
  const { value } = useLoaded(key, (data) =>
    popularCourses(data, term, courses, preferences, language),
  );
  return { list: value, forDegree: false };
}

/** Adds a well-liked course that fits. Returns its code, or null when none does. */
export async function pickElective(): Promise<string | null> {
  const data = await loadData();
  const { term, preferences } = planner.store.getState();
  const { courses } = planner.plan;
  const mine = new Set(courses.map((code) => code.split(" ")[0]));
  const liked = [...data.courses.values()]
    .filter(
      (c) =>
        term !== null &&
        c.terms.includes(term) &&
        /^[12]/.test(c.number) &&
        !mine.has(c.subject) &&
        !courses.includes(c.code) &&
        !preferences.never.includes(c.code) &&
        c.credits > 0,
    )
    .sort((a, b) => b.average + b.survey - (a.average + a.survey))
    .slice(0, 80)
    // Another order each time, so that undoing and asking again gives a new one.
    .map((course) => ({ course, at: Math.random() }))
    .sort((a, b) => a.at - b.at)
    .map(({ course }) => course);
  return planner.addFirstFitting(liked);
}
