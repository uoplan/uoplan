import type { Options } from "../shared/options.ts";
import type { Term } from "../shared/types.ts";

/** The steps every school does its own way. Each writes files in the school's data folder. */
export type SchoolStep =
  | "catalogue"
  | "schedules"
  | "disciplines"
  | "dates"
  | "grades"
  | "feedback";

export interface SchoolScraper {
  /** The number in https://www.ratemyprofessors.com/school/<number>. */
  rateMyProfessorsId: number;
  /** Publishes its important dates in French too. */
  frenchDates: boolean;
  /** Puts an instructor's name as the timetable has it in the form "First Last". */
  instructorName?: (name: string) => string;
  /** The terms one can plan now, as the school's class search lists them. */
  fetchTerms: () => Promise<Term[]>;
  steps: Partial<Record<SchoolStep, (options: Options) => Promise<void>>>;
}
