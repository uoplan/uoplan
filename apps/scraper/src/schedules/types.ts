import type { DayOfWeekCode } from "@uoplan/domain/dataTypes";

/** ISO dates, both included. */
export type DateRange = [start: string, end: string];

export interface MeetingTime {
  day: DayOfWeekCode;
  startMinutes: number;
  endMinutes: number;
  virtual: boolean;
  /** The first instructor of this meeting; `instructors` on the section has everyone. */
  instructor: string | null;
  meetingDates: DateRange | null;
}

export interface ComponentSection {
  section: string;
  sectionCode: string | null;
  component: string | null;
  session: string | null;
  /** Only meetings with a day and a time. */
  times: MeetingTime[];
  /**
   * Carleton: "open", "full", "waitlist" (full, but the waitlist has room) or
   * "closed" (registration closed). uOttawa: "Open" or "Closed", as the site says.
   */
  status: string | null;
  /** The whole section is taught online, with or without class times. */
  online?: true;
  /** Everyone teaching the section, in page order, without placeholders such as "Staff". */
  instructors?: string[];
  topic?: string;
  crn?: string;
  /**
   * Sections to register in together with this one (Carleton's "Also Register in").
   * Take one from EACH group: `[["A1", "A2"], ["L1"]]` is "(A1 or A2) and L1".
   * Entries are section codes of the same course; a section of another course
   * would be written with its course code, "MATH 1004 A1".
   */
  links?: string[][];
  /** First and last day of a section without class times. */
  dates?: DateRange;
  /** The section information text, as the school wrote it. */
  note?: string;
  /** Filled by grade enrichment from `grades.json` when present. */
  distribution?: Record<string, number>;
}

export interface CourseSchedule {
  subject: string;
  catalogNumber: string;
  courseCode: string;
  title: string | null;
  timeZone: string;
  components: Record<string, ComponentSection[]>;
}

export interface SchedulesData {
  termId: string;
  totalCourses: number;
  totalWithSchedules: number;
  schedules: CourseSchedule[];
}
