/** Turns the school's table of dates into a list to read from top to bottom. */

import type { DatesFile, ImportantDate, IsoDate } from "@uoplan/data/schema";

export interface Entry {
  id: string;
  title: string;
  detail: string;
  /** Absent when the school gives no exact day. */
  from?: IsoDate;
  to?: IsoDate;
}

export interface Words {
  begin: string;
  end: string;
  makeup: string;
}

/** The day at the schools, as "2027-01-11". */
export const today = (now = new Date()): IsoDate =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(now);

export const daysUntil = (from: IsoDate, day: IsoDate): number =>
  Math.round((Date.parse(day) - Date.parse(from)) / 86_400_000);

export const isOver = (entry: Entry, day: IsoDate): boolean =>
  (entry.to ?? entry.from ?? day) < day;

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

const sentences = (parts: string[]): string =>
  parts
    .map((part) => capital(part.trim().replace(/\.$/, "")))
    .filter(Boolean)
    .map((part) => `${part}.`)
    .join(" ");

/**
 * "First day to enrol (graduate students). Ask your faculty." → "First day to
 * enrol" and "Graduate students. Ask your faculty."
 */
export function splitTopic(topic: string): { title: string; detail: string } {
  // Three letters before the stop, so that "p.m. " does not end a sentence.
  const [, first, more = ""] = /^(.*?(?:[\p{L}\d]{3}|\)))\.(?:\s+(.*))?$/su.exec(topic) ?? [
    "",
    topic,
  ];
  // "Exam period : exams take place…", but not "Session A : last day to…".
  const [, name, about] = /^(?!Session)([^:]+)\s:\s(.+)$/su.exec(first) ?? ["", first, ""];
  let title = name;
  const details: string[] = [];
  for (;;) {
    const found = /^(.+?)\s*\(([^()]*)\)$/su.exec(title);
    if (!found) break;
    title = found[1];
    details.unshift(found[2]);
  }
  const [start, ...rest] = title.split(/\s+[—–]\s+/);
  const detail = sentences([...rest, ...details, about, more]).replaceAll(/\s+[—–]\s+/g, ", ");
  return { title: capital(start), detail };
}

const TIME = /\d\s?[ap]\.?m\b|\d\s?h\b|noon|midnight|midi|minuit/i;

/** "Course dates", "Courses (Session A)" or "Période des cours", not evaluations or welcome days. */
const isCourseDates = ({ effect, topic }: ImportantDate): boolean =>
  effect === "structural" && /^(?:courses?|période des cours)\b/i.test(topic);

function read(date: ImportantDate, words: Words, plainDays: Set<IsoDate>): Entry[] {
  const { id, topic, text, from, to } = date;
  if (!from) {
    // Without any number it only says to ask someone.
    return /\d/.test(text) ? [{ id, title: splitTopic(topic).title, detail: text }] : [];
  }
  if (date.effect === "schedule_replacement") {
    return [{ id, title: words.makeup, detail: topic, from, to }];
  }
  // The first row is the whole term, which runs longer than its classes.
  if (date.effect === "structural" && id.endsWith(":r0")) return [];
  const { title, detail } = splitTopic(topic);
  if (!isCourseDates(date)) {
    const extra = [date.group, detail, TIME.test(text) && text].filter(Boolean).join(" ");
    return [{ id, title, detail: extra, from, to }];
  }
  return [
    { id: `${id}:begin`, title: words.begin, detail, from },
    { id: `${id}:end`, title: words.end, detail, from: to ?? from },
  ].filter((entry) => !plainDays.has(entry.from));
}

/** In order, with the ones that have no exact day last. */
export function entriesOf(dates: ImportantDate[], words: Words): Entry[] {
  // Some schools list the first and last day of classes themselves.
  const plainDays = new Set(
    dates.flatMap((d) => (d.effect === "informational" && d.from ? [d.from] : [])),
  );
  return dates
    .flatMap((date) => read(date, words, plainDays))
    .sort((a, b) => (a.from ?? "9").localeCompare(b.from ?? "9"));
}

type DatesTerm = DatesFile["terms"][number];

const lastDay = ({ dates }: DatesTerm): IsoDate =>
  dates.reduce((last, { from = "", to = from }) => (to > last ? to : last), "");

/** Terms with something still to come. */
export const openTerms = (file: DatesFile, day: IsoDate): DatesTerm[] =>
  file.terms.filter((term) => lastDay(term) >= day);

/** The term to show first: the one with classes or exams, else the next. */
export function currentTerm(terms: DatesTerm[], day: IsoDate): DatesTerm | undefined {
  const EXAM_DAYS = 14;
  return terms.find(({ dates }) => {
    const coming = dates.some((d) => d.effect !== "structural" && (d.to ?? d.from ?? "") >= day);
    const end = dates.find(isCourseDates)?.to;
    return coming && end !== undefined && daysUntil(end, day) <= EXAM_DAYS;
  });
}
