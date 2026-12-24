/** Calendar files (RFC 5545) that Google, Apple and Outlook calendars import. */

import type {
  CourseCode,
  ImportantDate,
  IsoDate,
  Meeting,
  People,
  Section,
  Term,
} from "@uoplan/data/schema";
import { termOf } from "@uoplan/data/term";
import { addDays, classDates, daysBetween } from "./classDates.ts";

export { classDates } from "./classDates.ts";
export type { ClassDates } from "./classDates.ts";

export interface CalendarCourse {
  code: CourseCode;
  title: string;
  /** The sections taken, one of each type. */
  sections: Section[];
  /** Everyone the sections refer to. */
  people: People;
}

export interface CalendarOptions {
  name: string;
  term: Term;
  courses: CalendarCourse[];
  locale: "en" | "fr";
  /** When the file is made. */
  now?: Date;
}

const ZONE = "America/Toronto";

/** The rules in force since 2007, which cover every term we have. */
const TIME_ZONE = [
  "BEGIN:VTIMEZONE",
  `TZID:${ZONE}`,
  "BEGIN:DAYLIGHT",
  "TZOFFSETFROM:-0500",
  "TZOFFSETTO:-0400",
  "TZNAME:EDT",
  "DTSTART:20070311T020000",
  "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU",
  "END:DAYLIGHT",
  "BEGIN:STANDARD",
  "TZOFFSETFROM:-0400",
  "TZOFFSETTO:-0500",
  "TZNAME:EST",
  "DTSTART:20071104T020000",
  "RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU",
  "END:STANDARD",
  "END:VTIMEZONE",
];

const WORDS = {
  en: { online: "Online", replaces: "Replaces the class of" },
  fr: { online: "En ligne", replaces: "Remplace le cours du" },
};

const escapeText = (text: string): string =>
  text
    .replaceAll(/\r\n?/g, "\n")
    // oxlint-disable-next-line no-control-regex
    .replaceAll(/[\0-\x08\x0B-\x1F\x7F]/g, "")
    .replaceAll(/[\\;,]/g, String.raw`\$&`)
    .replaceAll("\n", String.raw`\n`);

const compact = (date: IsoDate): string => date.replaceAll("-", "");

function localTime(date: IsoDate, minutes: number): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${compact(date)}T${two(Math.floor(minutes / 60))}${two(minutes % 60)}00`;
}

const utcStamp = (date: Date): string =>
  `${date.toISOString().slice(0, 19).replaceAll(/[-:]/g, "")}Z`;

/** Lines hold at most 75 bytes; longer ones go on after a line break and a space. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  let folded = "";
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) {
      folded += "\r\n ";
      bytes = 1;
    }
    folded += char;
    bytes += size;
  }
  return folded;
}

function calendar(name: string, body: string[]): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//uoplan//uoplan.party//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(name)}`,
    ...body,
    "END:VCALENDAR",
  ];
  return lines.map((line) => `${fold(line)}\r\n`).join("");
}

interface Event {
  uid: string;
  summary: string;
  description: string;
  location?: string;
  /** Date and recurrence lines. */
  when: string[];
}

const eventLines = (event: Event, now: Date): string[] => [
  "BEGIN:VEVENT",
  `UID:${event.uid}@uoplan.party`,
  `DTSTAMP:${utcStamp(now)}`,
  ...event.when,
  `SUMMARY:${escapeText(event.summary)}`,
  ...(event.description ? [`DESCRIPTION:${escapeText(event.description)}`] : []),
  ...(event.location ? [`LOCATION:${escapeText(event.location)}`] : []),
  "END:VEVENT",
];

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/**
 * One event repeating every week, or every few weeks, with exceptions for the
 * dates skipped. Many calendars ignore RDATE, so it is not used.
 */
function occurrences(dates: IsoDate[], [, start, end]: Meeting): string[] {
  const [first] = dates;
  const lines = [
    `DTSTART;TZID=${ZONE}:${localTime(first, start)}`,
    `DTEND;TZID=${ZONE}:${localTime(first, end)}`,
  ];
  if (dates.length === 1) return lines;

  const weeks = dates.map((date) => daysBetween(first, date) / 7);
  const interval = weeks.reduce(gcd);
  const count = weeks.at(-1)! / interval + 1;
  const every = interval > 1 ? `;INTERVAL=${interval}` : "";
  lines.push(`RRULE:FREQ=WEEKLY${every};COUNT=${count}`);

  const skipped = Array.from({ length: count }, (_, i) => i * interval)
    .filter((week) => !weeks.includes(week))
    .map((week) => localTime(addDays(first, week * 7), start));
  if (skipped.length > 0) lines.push(`EXDATE;TZID=${ZONE}:${skipped.join(",")}`);
  return lines;
}

/** A timetable as a calendar file. Sections without class times are left out. */
export function toCalendar(options: CalendarOptions): string {
  const { name, term, courses, locale, now = new Date() } = options;
  const words = WORDS[locale];
  const events: Event[] = [];

  for (const { code, title, sections, people } of courses) {
    for (const section of sections) {
      const professors = section.professors?.flatMap((ref) => people[ref]?.[0] ?? []) ?? [];
      const about = [title, `${section.type} ${section.id}`, professors.join(", ")].filter(Boolean);

      for (const meeting of section.meetings) {
        const [day, start, end, , online] = meeting;
        const { regular, moved } = classDates(meeting, termOf(term, code));
        const uid = [term.id, code, section.type, section.id, day, start, end, online ?? 0]
          .join("-")
          .replaceAll(" ", "");
        const event = {
          uid,
          summary: `${code} ${section.type}`,
          description: about.join("\n"),
          location: online && words.online,
        };
        if (regular.length > 0) events.push({ ...event, when: occurrences(regular, meeting) });
        for (const { from, to } of moved) {
          events.push({
            ...event,
            uid: `${uid}-${from}`,
            description: [...about, `${words.replaces} ${from}`].join("\n"),
            when: occurrences([to], meeting),
          });
        }
      }
    }
  }
  return calendar(name, [...TIME_ZONE, ...events.flatMap((event) => eventLines(event, now))]);
}

/** Important dates as all-day events. Dates the school left open are left out. */
export function datesToCalendar(
  dates: ImportantDate[],
  { name, now = new Date() }: { name: string; now?: Date },
): string {
  const events = dates.flatMap((date): Event[] => {
    // "Structural" ones only say when the term runs.
    if (!date.from || date.effect === "structural") return [];
    const [summary] = date.topic.split(/\.\s/);
    const topic = summary === date.topic ? "" : date.topic;
    return [
      {
        uid: date.id,
        summary,
        description: [topic, date.group, date.text].filter(Boolean).join("\n"),
        when: [
          `DTSTART;VALUE=DATE:${compact(date.from)}`,
          // The end date itself is not included.
          `DTEND;VALUE=DATE:${compact(addDays(date.to ?? date.from, 1))}`,
          "TRANSP:TRANSPARENT",
        ],
      },
    ];
  });
  return calendar(
    name,
    events.flatMap((event) => eventLines(event, now)),
  );
}
