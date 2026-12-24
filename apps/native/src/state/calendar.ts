/** Puts classes and dates in the phone's own calendar. */

import type { IsoDate, Term } from "@uoplan/data/schema";
import { termOf } from "@uoplan/data/term";
import { classDates } from "@uoplan/exchange/ics";
import type { CalendarCourse } from "@uoplan/exchange/ics";
import { Platform } from "react-native";
import { storage } from "./files";
import { schoolTime } from "./schoolTime";

export interface CalendarEvent {
  title: string;
  notes: string;
  location?: string;
  startDate: Date;
  endDate: Date;
  allDay?: boolean;
  timeZone?: string;
}

/** One event for each class of the term, without the ones that fall on a break. */
export function classEvents(term: Term, courses: readonly CalendarCourse[], online: string) {
  return courses.flatMap(({ code, title, people, sections }) =>
    sections.flatMap(({ type, id, professors = [], meetings }) => {
      const names = professors.flatMap((ref) => people[ref]?.[0] ?? []);
      const notes = [title, `${type} ${id}`, ...names].filter(Boolean).join("\n");
      return meetings.flatMap((meeting): CalendarEvent[] => {
        const [, start, end, , isOnline] = meeting;
        const { regular, moved } = classDates(meeting, termOf(term, code));
        return [...regular, ...moved.map(({ to }) => to)].map((date) => ({
          title: `${code} ${type}`,
          notes,
          location: isOnline ? online : undefined,
          startDate: schoolTime(date, start),
          endDate: schoolTime(date, end),
        }));
      });
    }),
  );
}

interface Day {
  title: string;
  detail: string;
  from: IsoDate;
  to?: IsoDate;
}

/** Events that last whole days. */
export const dayEvents = (days: readonly Day[]): CalendarEvent[] =>
  days.map(({ title, detail, from, to = from }) => ({
    title,
    notes: detail,
    allDay: true,
    // Android counts days in UTC and wants the day after the last one.
    ...(Platform.OS === "android"
      ? {
          startDate: new Date(from),
          endDate: new Date(Date.parse(to) + 86_400_000),
          timeZone: "UTC",
        }
      : { startDate: new Date(`${from}T00:00:00`), endDate: new Date(`${to}T00:00:00`) }),
  }));

const COLOR = "#2456e6";
const idKey = (name: string) => `calendar ${name}`;

/**
 * Makes a calendar with the events. It takes the place of the one the app made
 * before under the same name. Returns false when the student does not allow it.
 */
export async function saveToCalendar(name: string, events: CalendarEvent[]): Promise<boolean> {
  // Only loaded when asked for, as few students need it at each start.
  const Calendar = await import("expo-calendar");
  const { granted } = await Calendar.requestCalendarPermissions(false);
  if (!granted) return false;

  const shared = { title: name, color: COLOR, entityType: Calendar.EntityTypes.EVENT };
  const calendar = await Calendar.createCalendar(
    Platform.OS === "ios"
      ? { ...shared, sourceId: Calendar.getDefaultCalendarSync().source.id }
      : {
          ...shared,
          name,
          source: { isLocalAccount: true, name: "uoplan", type: "LOCAL" },
          ownerAccount: "uoplan",
          accessLevel: Calendar.CalendarAccessLevel.OWNER,
          isVisible: true,
          isSynced: true,
        },
  );
  try {
    for (const event of events) await calendar.createEvent(event);
  } catch (error) {
    // Half a timetable is worse than none.
    await calendar.delete();
    throw error;
  }

  // By its number: a calendar with the same name could be the student's own.
  const before = storage.getItem(idKey(name));
  storage.setItem(idKey(name), calendar.id);
  const all = await Calendar.getCalendars(Calendar.EntityTypes.EVENT);
  await all.find(({ id }) => id === before)?.delete();
  return true;
}
