import type { DayCode } from "../../../shared/types.ts";
import { normalizeWhitespace } from "../../../shared/text.ts";

const MONTHS: Record<string, string> = {
  Apr: "04",
  Aug: "08",
  Dec: "12",
  Feb: "02",
  Jan: "01",
  Jul: "07",
  Jun: "06",
  Mar: "03",
  May: "05",
  Nov: "11",
  Oct: "10",
  Sep: "09",
};

const DAY_MAP: Record<string, DayCode> = {
  Fri: "Fr",
  Mon: "Mo",
  Sat: "Sa",
  Sun: "Su",
  Thu: "Th",
  Tue: "Tu",
  Wed: "We",
};

function parseTimeToMinutes(text: string): number | null {
  const match = normalizeWhitespace(text).match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hours = Number.parseInt(match[1]!, 10);
  const minutes = Number.parseInt(match[2]!, 10);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function parseDayList(text: string): DayCode[] {
  return normalizeWhitespace(text)
    .split(" ")
    .map((day) => DAY_MAP[day])
    .filter((day): day is DayCode => day != null);
}

export function parseDateRange(text: string): { startDate: string | null; endDate: string | null } {
  const match = normalizeWhitespace(text).match(
    /([A-Z][a-z]{2})\s+(\d{1,2}),\s+(\d{4})\s+to\s+([A-Z][a-z]{2})\s+(\d{1,2}),\s+(\d{4})/,
  );
  if (!match) return { startDate: null, endDate: null };
  const startMonth = MONTHS[match[1]!];
  const endMonth = MONTHS[match[4]!];
  if (!startMonth || !endMonth) return { startDate: null, endDate: null };
  return {
    startDate: `${match[3]}-${startMonth}-${match[2]!.padStart(2, "0")}`,
    endDate: `${match[6]}-${endMonth}-${match[5]!.padStart(2, "0")}`,
  };
}

export function parseTimeRange(text: string): {
  startMinutes: number | null;
  endMinutes: number | null;
} {
  const match = normalizeWhitespace(text).match(/^(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})$/);
  if (!match) return { startMinutes: null, endMinutes: null };
  return {
    startMinutes: parseTimeToMinutes(match[1]!),
    endMinutes: parseTimeToMinutes(match[2]!),
  };
}
