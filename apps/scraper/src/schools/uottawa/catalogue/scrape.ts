import pLimit from "p-limit";
import { processRequirements } from "../../../catalogue/requirements.ts";
import { CatalogueSchema } from "../../../catalogue/schema.ts";
import { academicYear, scrapeYears } from "../../../catalogue/years.ts";
import type { ScrapedYear } from "../../../catalogue/years.ts";
import { NotFoundError } from "../../../shared/errors.ts";
import type { Options } from "../../../shared/options.ts";
import { scrapeCourses } from "./courses.ts";
import { readProgramLinks, readSubjectLinks } from "./links.ts";
import { scrapeProgram } from "./programs.ts";

const FIRST_YEAR = 2017;
const CONCURRENCY = 10;

async function readYear(year: number): Promise<ScrapedYear | null> {
  const archived = year !== academicYear();
  const folder = archived ? `/archive/${year}-${year + 1}` : "";
  let subjects: string[];
  let programUrls: string[];
  try {
    subjects = await readSubjectLinks(folder);
    programUrls = await readProgramLinks(folder);
  } catch (error) {
    // The archive of the last year appears some time after the year ends.
    if (archived && error instanceof NotFoundError) return null;
    throw error;
  }

  const limit = pLimit(CONCURRENCY);
  const missing: string[] = [];
  /** Some links lead nowhere. Any other problem stops the step, so that no year is half read. */
  const readAll = async <T>(urls: string[], read: (url: string) => Promise<T>): Promise<T[]> => {
    const one = async (url: string): Promise<T[]> => {
      try {
        return [await read(url)];
      } catch (error) {
        if (!(error instanceof NotFoundError)) throw error;
        missing.push(url);
        return [];
      }
    };
    return (await Promise.all(urls.map((url) => limit(one, url)))).flat();
  };

  const [courses, programs] = await Promise.all([
    readAll(subjects, scrapeCourses),
    readAll(programUrls, scrapeProgram),
  ]);
  const catalogue = CatalogueSchema.parse({
    courses: courses.flat().sort((a, b) => a.code.localeCompare(b.code)),
    programs: programs
      .sort((a, b) => a.url.localeCompare(b.url))
      .map((p) => ({ ...p, requirements: processRequirements(p.requirements) })),
  });
  return { catalogue, missing };
}

export async function scrapeCatalogue({ force }: Options): Promise<void> {
  await scrapeYears({
    school: "uottawa",
    firstYear: FIRST_YEAR,
    force,
    scrape: readYear,
    end: "",
    logCopy: true,
  });
}
