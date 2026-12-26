import type { CSSProperties } from "react";
import { classSlots, daysShown, hoursShown } from "@uoplan/planner";
import { dayName } from "../app/format.ts";
import { usePlan, useTerm } from "../app/planner.ts";
import { useLanguage } from "../app/text.ts";
import css from "./SmallWeek.module.css";

interface Props {
  className?: string;
  /** Names the days and the courses, where there is no list beside it. */
  named?: boolean;
}

/** Only the shape of the week. */
export function SmallWeek({ className = "", named = false }: Props) {
  const language = useLanguage();
  const term = useTerm();
  const { timetable, snapshots, colors } = usePlan();
  if (!term) return null;
  const slots = classSlots(term, timetable, snapshots);
  const days = daysShown(slots);
  const [from, to] = hoursShown(slots);
  const part = (minutes: number) => `${(100 * minutes) / (to - from)}%`;
  return (
    <div
      aria-hidden="true"
      className={`${css.week} ${className}`}
      style={{ "--days": days.length } as CSSProperties}
    >
      {named && (
        <div className={css.days}>
          {days.map((day) => (
            <b key={day}>{dayName(language, day, "short")}</b>
          ))}
        </div>
      )}
      <div className={css.hours}>
        {slots.map(({ key, course, day, start, end, lane, lanes }) => (
          <span
            key={key}
            style={{
              top: part(start - from),
              left: `${(100 * (day + lane / lanes)) / days.length}%`,
              width: `${100 / days.length / lanes}%`,
              height: part(end - start),
            }}
          >
            <i className={`color-${colors[course]}`}>{named && course}</i>
          </span>
        ))}
      </div>
    </div>
  );
}
