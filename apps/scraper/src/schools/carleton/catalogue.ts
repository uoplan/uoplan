import { academicYear, scrapeYears } from "../../catalogue/years.ts";
import type { Options } from "../../shared/options.ts";
import { scrapeCalendar } from "./calendar/scrape.ts";

/** Older years are on another site (www3) with quite different pages. */
const FIRST_YEAR = 2012;

/** How the calendar site writes an archived year in its addresses. */
export function archiveName(year: number): string {
  return year < 2014 ? `${year}-${String(year + 1).slice(2)}` : `${year}-${year + 1}`;
}

export async function scrapeCatalogue({ force }: Options): Promise<void> {
  await scrapeYears({
    school: "carleton",
    firstYear: FIRST_YEAR,
    force,
    scrape: (year) =>
      scrapeCalendar({ year: year === academicYear() ? undefined : archiveName(year) }),
    end: "\n",
    logCopy: false,
  });
}
