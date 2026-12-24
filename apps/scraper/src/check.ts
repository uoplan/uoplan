import { SCHOOLS } from "@uoplan/data/school";
import type { SchoolId } from "@uoplan/data/school";
import { SCRAPERS } from "./schools/index.ts";
import { exists, readJsonIfPresent } from "./shared/json.ts";
import { dataPath } from "./shared/paths.ts";
import type { Term } from "./shared/types.ts";

/** Far below what the schools have. Less than this means that the scraper broke. */
const LEAST = { courses: 500, programs: 50, scheduledCourses: 100 };

/**
 * Looks over a school's files before they go to the `data` branch: a changed site or an error
 * page would otherwise replace good data with nothing.
 */
async function findProblems(school: SchoolId): Promise<string[]> {
  const problems: string[] = [];
  const count = async (list: string, least: number, ...parts: string[]) => {
    const file = await readJsonIfPresent<Record<string, unknown[]>>(dataPath(school, ...parts));
    const found = file?.[list]?.length ?? 0;
    if (found < least) problems.push(`${parts.join("/")} has ${found} ${list}, not ${least}`);
    return file;
  };

  const manifest = await count("years", 1, "catalogue", "catalogue.json");
  // Only the latest year is new; the others were written once.
  const latest = Math.max(0, ...((manifest?.years ?? []) as number[]));
  if (latest > 0) {
    await count("courses", LEAST.courses, "catalogue", `catalogue.${latest}.json`);
    await count("programs", LEAST.programs, "catalogue", `catalogue.${latest}.json`);
  }

  const terms = await count("terms", 1, "terms.json");
  for (const { termId } of (terms?.terms ?? []) as Term[]) {
    await count("schedules", LEAST.scheduledCourses, "schedules", `schedules.${termId}.json`);
  }

  const files = [
    ...(SCHOOLS[school].has.grades ? ["grades.json"] : []),
    ...(SCRAPERS[school].frenchDates ? ["important-dates.fr.json"] : []),
  ];
  for (const file of files) {
    if (!(await exists(dataPath(school, file)))) problems.push(`${file} is missing`);
  }
  return problems;
}

export async function check(school: SchoolId): Promise<void> {
  const problems = await findProblems(school);
  if (problems.length > 0) {
    throw new Error(`The data of ${school} looks broken:\n- ${problems.join("\n- ")}`);
  }
  console.log(`The data of ${school} looks right.`);
}
