import { isPlaceholder } from "./instructors.ts";
import type { DateRange, MeetingTime } from "./types.ts";

/** The page sometimes lists a meeting twice; keep one, with a named instructor if either has one. */
export function withoutRepeats(times: MeetingTime[]): MeetingTime[] {
  const byKey = new Map<string, MeetingTime>();
  for (const time of times) {
    const key = [time.day, time.startMinutes, time.endMinutes, time.meetingDates].join("|");
    const same = byKey.get(key);
    if (!same) byKey.set(key, time);
    else if (isPlaceholder(same.instructor)) same.instructor = time.instructor ?? same.instructor;
  }
  return [...byKey.values()];
}

/** The days from the first start to the last end, or undefined when no dates are known. */
export function spanDates(ranges: (DateRange | null)[]): DateRange | undefined {
  const known = ranges.filter((range) => range !== null);
  if (known.length === 0) return undefined;
  const starts = known.map(([start]) => start).sort();
  const ends = known.map(([, end]) => end).sort();
  return [starts[0], ends.at(-1)!];
}
