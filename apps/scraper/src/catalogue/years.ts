import fs from "node:fs/promises";
import type { SchoolId } from "@uoplan/data/school";
import { BotChallengeError } from "../shared/errors.ts";
import { exists, readJsonIfPresent, writeJson } from "../shared/json.ts";
import { dataPath } from "../shared/paths.ts";
import { catalogueYears, updateIndices } from "./indices.ts";
import type { Catalogue } from "./schema.ts";

/** The year in which the current academic year began. Years begin in September. */
export function academicYear(today = new Date()): number {
  return today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1;
}

/**
 * Raise this after changing how the pages of the catalogue are read. Archived years are then
 * read once more. Prerequisites do not count, because the packer reads those again itself.
 */
export const PARSER = 4;

export interface ScrapedYear {
  catalogue: Catalogue;
  /** Addresses the site links to but does not have. */
  missing: string[];
}

export interface YearsPlan {
  school: SchoolId;
  /** The oldest year the school's site still has in a form we can read. */
  firstYear: number;
  /** Read the archived years again, though they do not change. */
  force: boolean;
  /** Reads a year. Null when the site has no such archive, which ends the search for more. */
  scrape: (year: number) => Promise<ScrapedYear | null>;
  /** What the school's files end with; see `writeJson`. */
  end: "\n" | "";
  /** Log the missing pages for the copied year as well. */
  logCopy: boolean;
}

/**
 * Writes `catalogue/catalogue.<year>.json` for every year, the list of years in
 * `catalogue.json`, the log of missing pages in `catalogue.missing.json`, and
 * the course and program lists in `indices.json`.
 */
export async function scrapeYears(plan: YearsPlan): Promise<void> {
  const { school, end } = plan;
  const file = (name: string | number) => dataPath(school, "catalogue", `catalogue.${name}.json`);
  const manifest = await readJsonIfPresent<{ parser?: number }>(
    dataPath(school, "catalogue", "catalogue.json"),
  );
  const keepOld = !plan.force && manifest?.parser === PARSER;
  let parser: number | undefined = PARSER;
  const missing = (await readJsonIfPresent<Record<string, string[]>>(file("missing"))) ?? {};
  const current = academicYear();

  const save = async (year: number, { catalogue, missing: pages }: ScrapedYear) => {
    const { courses, programs } = catalogue;
    if (courses.length === 0) {
      // An empty file would show up on the site as a year without courses.
      console.warn(`No courses for ${year}, so nothing was written (${pages.length} missing).`);
      return;
    }
    await writeJson(file(year), catalogue, end);
    console.log(
      `${year}: ${courses.length} courses, ${programs.length} programs, ${pages.length} missing`,
    );
  };

  for (let year = plan.firstYear; year < current; year++) {
    const has = await exists(file(year));
    if (keepOld && has) continue;
    let result: ScrapedYear | null;
    try {
      result = await plan.scrape(year);
    } catch (error) {
      if (!(error instanceof BotChallengeError) || !has) throw error;
      // The next run tries again, since the list of years keeps its old number.
      console.warn(`::warning title=Archive blocked::${error.message}. Keeping the last files.`);
      parser = manifest?.parser;
      break;
    }
    if (!result) {
      console.warn(`There is no archive of ${year}, so no later one is tried.`);
      break;
    }
    await save(year, result);
    if (result.missing.length > 0) missing[year] = result.missing.sort();
  }

  // The current year can change every day.
  try {
    const result = await plan.scrape(current);
    if (!result) throw new Error(`The site has no catalogue for ${current}.`);
    await save(current, result);
    if (result.missing.length > 0) missing[current] = result.missing.sort();
    else delete missing[current];
  } catch (error) {
    if (!(error instanceof BotChallengeError) || !(await exists(file(current)))) throw error;
    console.warn(
      `::warning title=Catalogue live scrape blocked::${error.message}. Keeping the last file.`,
    );
  }

  // From January to August the calendar year is ahead of the academic year.
  const calendarYear = new Date().getFullYear();
  if (calendarYear !== current) {
    await fs.copyFile(file(current), file(calendarYear));
    if (plan.logCopy) {
      if (missing[current]?.length) missing[calendarYear] = missing[current];
      else delete missing[calendarYear];
    }
  }

  await writeJson(file("missing"), missing, end);
  const years = (await catalogueYears(school)).reverse();
  await writeJson(dataPath(school, "catalogue", "catalogue.json"), { years, parser }, end);
  await updateIndices(school);
}
