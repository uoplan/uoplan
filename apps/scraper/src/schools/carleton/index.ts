import type { SchoolScraper } from "../types.ts";
import { scrapeCatalogue } from "./catalogue.ts";
import { scrapeDates } from "./dates.ts";
import { scrapeDisciplines } from "./disciplines.ts";
import { firstNameFirst } from "./instructorName.ts";
import { fetchTerms, scrapeSchedules } from "./schedules.ts";

export const carleton: SchoolScraper = {
  rateMyProfessorsId: 1420,
  frenchDates: false,
  instructorName: firstNameFirst,
  fetchTerms,
  steps: {
    catalogue: scrapeCatalogue,
    schedules: scrapeSchedules,
    disciplines: scrapeDisciplines,
    dates: scrapeDates,
  },
};
