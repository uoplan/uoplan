import type { Course, SchoolData } from "@uoplan/data";
import { catalogueOf, languageTwin, matches, openNeeds } from "@uoplan/degree";
import type { Degree, Saved } from "@uoplan/planner";
import { degreeProgress } from "../../app/degree.ts";

/** Tells which courses would fill a requirement that is still open. */
export async function neededTest(
  data: SchoolData,
  saved: Pick<Saved, "plans" | "terms"> & { degree: Degree },
): Promise<(course: Course) => boolean> {
  const { progress } = await degreeProgress(data, saved);
  const needs = openNeeds(progress);
  const listed = new Set(
    needs.flatMap((need) => need.courses.flatMap((code) => [code, languageTwin(code)])),
  );
  // Nearly any course can be a free elective, so those would hide the rest.
  const filters = needs.flatMap((need) => need.filters.filter((f) => f.subjects && !f.approval));
  const catalogue = catalogueOf(data);
  return ({ code, aliases }) =>
    [code, ...aliases].some((c) => listed.has(c)) ||
    filters.some((filter) => matches(filter, code, catalogue));
}
