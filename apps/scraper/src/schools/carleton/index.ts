import type { SchoolScraper } from "../types.ts";
import { parseCarletonPrereqs } from "./calendar/parsePrereqs.ts";
import { scrapeCatalogue } from "./catalogue.ts";
import { scrapeDates } from "./dates.ts";
import { scrapeDisciplines } from "./disciplines.ts";
import { firstNameFirst } from "./instructorName.ts";
import { fetchTerms, scrapeSchedules } from "./schedules.ts";

export const carleton: SchoolScraper = {
  rateMyProfessorsId: 1420,
  frenchDates: false,
  instructorName: firstNameFirst,
  parsePrerequisites: parseCarletonPrereqs,
  fetchTerms,
  steps: {
    catalogue: scrapeCatalogue,
    schedules: scrapeSchedules,
    disciplines: scrapeDisciplines,
    dates: scrapeDates,
  },
};
