/**
 * What a student has left to do for a degree.
 *
 * ```ts
 * const catalogue = catalogueOf(school);
 * const program = { id: summary.slug, title: summary.title, rules: await school.rules(summary.file) };
 * const progress = evaluateDegree({ programs: [program], taken, catalogue, assigned });
 * const record = studentRecord(takenBeforeTheTerm, catalogue);
 * const next = suggestCourses({ progress, record, requires, offered });
 * ```
 *
 * - `evaluateDegree` puts each course where it is of most use, so that a student
 *   who can meet every requirement is shown as having done so. `assigned` maps
 *   course codes to requirement ids the student chose instead.
 * - `openNeeds` lists what could fill the requirements that are not complete.
 *   A need has course codes, filters for a course search, or both.
 * - `prerequisiteStatus` tells whether a course can be taken, and why not.
 * - `opensDoorTo` lists the courses that ask for a course.
 * - `suggestCourses` ranks what to take next among the courses given in a term.
 * - `immersionProgress` checks the French immersion designation.
 *
 * Inside, `read.ts` and `title.ts` make sense of the catalogue's rows,
 * `assign.ts` matches courses to them, and `evaluate.ts` reports the result.
 */

export { catalogueOf, languageTwin, type Catalogue } from "./catalogue.ts";
export {
  evaluateDegree,
  openNeeds,
  type CourseStatus,
  type DegreeInput,
  type Need,
  type Progress,
  type Requirement,
  type TakenCourse,
} from "./evaluate.ts";
export { matches, type CourseFilter } from "./filter.ts";
export { immersionProgress, type Count, type ImmersionProgress } from "./immersion.ts";
export {
  opensDoorTo,
  prerequisiteStatus,
  studentRecord,
  type Met,
  type PrerequisiteStatus,
  type StudentRecord,
} from "./prerequisites.ts";
export { statedCredits } from "./credits.ts";
export type { Program } from "./read.ts";
export { suggestCourses, type SuggestInput, type Suggestion } from "./suggest.ts";
