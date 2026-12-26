import type { Term } from "@uoplan/data/schema";
import { classSlots, daysShown } from "@uoplan/planner";
import type { Plan } from "@uoplan/planner";
import type { CSSProperties } from "react";
import { dayName, time } from "../../app/format.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import css from "./YourDays.module.css";

const text = defineText({
  en: { free: "Free", more: (n: number) => `+${n} more`, unplaced: "No set time" },
  fr: { free: "Libre", more: (n) => `+${n}`, unplaced: "Sans heure fixe" },
});

/** More in one day would make the card higher than what is under it. */
const SHOWN = 4;

/** The classes of a plan, under the day they are on. */
export function YourDays({ plan, term }: { plan: Plan; term: Term }) {
  const t = useText(text);
  const language = useLanguage();
  const { courses, colors, timetable, snapshots } = plan;
  const slots = classSlots(term, timetable, snapshots);
  const days = daysShown(slots).map((day) => {
    // Two groups that take turns have the same time.
    const classes = new Map(
      slots.filter((s) => s.day === day).map((s) => [`${s.course} ${s.start}`, s]),
    );
    return { day, classes: [...classes.values()].sort((a, b) => a.start - b.start) };
  });
  const unplaced = courses.filter((code) => !slots.some(({ course }) => course === code));
  return (
    <>
      {slots.length > 0 && (
        <span className={css.days} style={{ "--days": days.length } as CSSProperties}>
          {days.map(({ day, classes }) => {
            // One more fits where the line that counts it would be.
            const count = classes.length > SHOWN + 1 ? SHOWN : classes.length;
            return (
              <span key={day} className={css.day}>
                <span className={css.name}>{dayName(language, day, "short")}</span>
                {classes.length === 0 && <span className={css.note}>{t.free}</span>}
                {classes.slice(0, count).map(({ key, course, start }) => (
                  <span key={key} className={`${css.class} color-${colors[course]}`}>
                    <b>{course}</b> <span>{time(start)}</span>
                  </span>
                ))}
                {count < classes.length && (
                  <span className={css.note}>{t.more(classes.length - count)}</span>
                )}
              </span>
            );
          })}
        </span>
      )}
      {unplaced.length > 0 && (
        <span className={css.unplaced}>
          {slots.length > 0 && <span className={css.name}>{t.unplaced}</span>}
          {unplaced.map((code) => (
            <b key={code} className={`${css.class} color-${colors[code]}`}>
              {code}
            </b>
          ))}
        </span>
      )}
    </>
  );
}
