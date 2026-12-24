/** What several steps and both schools write in the same shape. */

export type DayCode = "Mo" | "Tu" | "We" | "Th" | "Fr" | "Sa" | "Su";

export interface Term {
  termId: string;
  name: string;
}

export type ImportantDateEffect =
  | "structural"
  | "no_classes"
  | "schedule_replacement"
  | "deadline"
  | "informational";

export type ImportantDateCategory =
  | "overview"
  | "breaks"
  | "schedule_changes"
  | "enrolment"
  | "grades_exams"
  | "tuition"
  | "student_services"
  | "graduate_reports"
  | "academic_integrity"
  | "program_changes"
  | "other";

export type ImportantDateSeason = "winter" | "spring-summer" | "fall";

export interface ImportantDateInterval {
  startDate: string;
  endDate: string;
  startMinutes?: number;
  endMinutes?: number;
}

/** The classes of `sourceDay` move from one date to another. */
export interface ScheduleReplacement {
  cancelledDate: string;
  replacementDate: string;
  sourceDay: DayCode;
}

export interface ImportantDateItem {
  id: string;
  topic: string;
  dateText: string;
  effect: ImportantDateEffect;
  interval?: ImportantDateInterval;
  replacement?: ScheduleReplacement;
  /** The French page lacks this item, so it has the English text. */
  usedEnglishFallback?: boolean;
}

export interface ImportantDateGroup {
  id: string;
  label?: string;
  /** The session the dates are for, such as "A", from the English page. */
  sessionCode?: string;
  items: ImportantDateItem[];
}

export interface ImportantDateSession {
  code: string;
  courseInterval: ImportantDateInterval;
}

export interface ImportantDateSection {
  id: string;
  label: string;
  category: ImportantDateCategory;
  groups: ImportantDateGroup[];
}

export interface ImportantDateTerm {
  sourceId: string;
  termId?: string;
  label: string;
  season: ImportantDateSeason;
  year: number;
  sourcePublished: string;
  termInterval: ImportantDateInterval;
  courseInterval: ImportantDateInterval;
  sections: ImportantDateSection[];
  sessions: ImportantDateSession[];
}

export interface ImportantDatesData {
  locale: "en" | "fr-CA";
  sourceUrl: string;
  reviewedText?: string;
  terms: ImportantDateTerm[];
}
