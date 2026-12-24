import type { CourseSchedule } from "../../../schedules/types.ts";

/**
 * Join the results of several searches of one term. A section found by more than one
 * search is the same on each page, except that only the online search marks it online.
 */
export function mergeSchedules(searches: CourseSchedule[][]): CourseSchedule[] {
  const courses = new Map<string, CourseSchedule>();
  for (const course of searches.flat()) {
    const known = courses.get(course.courseCode);
    if (!known) {
      courses.set(course.courseCode, course);
      continue;
    }
    for (const [component, sections] of Object.entries(course.components)) {
      const list = (known.components[component] ??= []);
      for (const section of sections) {
        const same = list.find((s) => s.section === section.section);
        if (!same) list.push(section);
        else if (section.online) {
          same.online = true;
          for (const time of same.times) time.virtual = true;
        }
      }
    }
  }
  return [...courses.values()];
}
