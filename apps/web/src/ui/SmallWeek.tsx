import type { CSSProperties } from "react";
import { classSlots, daysShown, hoursShown } from "@uoplan/planner";
import { usePlan, useTerm } from "../app/planner.ts";
import css from "./SmallWeek.module.css";

/** Only the shape of the week, for beside a list that has the times. */
export function SmallWeek({ className = "" }: { className?: string }) {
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
          <i className={`color-${colors[course]}`} />
        </span>
      ))}
    </div>
  );
}
