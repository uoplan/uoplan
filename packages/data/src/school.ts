/**
 * The schools. This is the only place in the shared code that names one:
 * everything else asks what a school offers.
 */

export type SchoolId = "uottawa" | "carleton";

export interface School {
  id: SchoolId;
  /** First part of its addresses, "" for the school that had the site first. */
  base: "" | "/carleton";
  name: string;
  nameFr: string;
  shortName: string;
  /** Credits of a usual one-term course. */
  courseCredits: number;
  has: {
    /** Grade distributions, and so averages and trends. */
    grades: boolean;
    /** Course survey results. */
    surveys: boolean;
    immersion: boolean;
    /** The same course in both languages under two codes: 2110 and 2510. */
    languageTwins: boolean;
    transcripts: boolean;
    /** Timetables from uoZone and uEnroll. */
    imports: boolean;
    /** The command line tool can enrol. */
    enrolTool: boolean;
  };
  datesUrl: string;
  transcriptUrl?: string;
  courseUrl: (code: string) => string;
}

const uottawa: School = {
  id: "uottawa",
  base: "",
  name: "University of Ottawa",
  nameFr: "Université d’Ottawa",
  shortName: "uOttawa",
  courseCredits: 3,
  has: {
    grades: true,
    surveys: true,
    immersion: true,
    languageTwins: true,
    transcripts: true,
    imports: true,
    enrolTool: true,
  },
  datesUrl: "https://www.uottawa.ca/study/important-academic-dates-deadlines",
  transcriptUrl:
    "https://www.uocampus.uottawa.ca/psp/csprpr9www/EMPLOYEE/SA/c/SA_LEARNER_SERVICES.SSS_TSRQST_UNOFF.GBL?languageCd=ENG",
  courseUrl: (code) => `https://catalogue.uottawa.ca/search/?P=${encodeURIComponent(code)}`,
};

const carleton: School = {
  id: "carleton",
  base: "/carleton",
  name: "Carleton University",
  nameFr: "Université Carleton",
  shortName: "Carleton",
  courseCredits: 0.5,
  has: {
    grades: false,
    surveys: false,
    immersion: false,
    languageTwins: false,
    transcripts: false,
    imports: false,
    enrolTool: false,
  },
  datesUrl: "https://calendar.carleton.ca/academicyear/",
  courseUrl: (code) => `https://calendar.carleton.ca/search/?P=${encodeURIComponent(code)}`,
};

export const SCHOOLS: Record<SchoolId, School> = { uottawa, carleton };

/** The school an address belongs to: "/carleton/schedule" is Carleton's. */
export function schoolOf(pathname: string): School {
  const found = Object.values(SCHOOLS).find(
    ({ base }) => base && (pathname === base || pathname.startsWith(`${base}/`)),
  );
  return found ?? uottawa;
}
