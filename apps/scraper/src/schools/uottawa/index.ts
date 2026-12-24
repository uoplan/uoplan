import { parseCoursePrerequisites } from "../../catalogue/prerequisites.ts";
import type { SchoolScraper } from "../types.ts";
import { scrapeCatalogue } from "./catalogue/scrape.ts";
import { scrapeDates } from "./dates/scrape.ts";
import { scrapeDisciplines } from "./disciplines.ts";
import { buildGrades } from "./grades/build.ts";
import { scrapeSchedules } from "./schedules/scrape.ts";
import { fetchTerms } from "./terms.ts";

export const uottawa: SchoolScraper = {
  rateMyProfessorsId: 1452,
  frenchDates: true,
  parsePrerequisites: parseCoursePrerequisites,
  fetchTerms,
  steps: {
    catalogue: scrapeCatalogue,
    schedules: scrapeSchedules,
    disciplines: scrapeDisciplines,
    dates: scrapeDates,
    grades: buildGrades,
    feedback: async (options) => {
      // It brings a browser and text recognition, which no other step should wait for.
      const { runFeedback } = await import("./feedback/run.ts");
      await runFeedback(options);
    },
  },
};
