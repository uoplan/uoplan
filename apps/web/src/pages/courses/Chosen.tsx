import { classSlots, daysShown, hoursShown } from "@uoplan/planner";
import { termName } from "../../app/format.ts";
import { usePlan, useTerm } from "../../app/planner.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { LinkButton } from "../../ui/Button.tsx";
import { ChosenCourses, CourseCount } from "../timetable/Sidebar.tsx";
import css from "./Chosen.module.css";

const text = defineText({
  en: { open: "Open timetable", empty: "The courses you add show up here." },
  fr: { open: "Ouvrir l’horaire", empty: "Les cours que vous ajoutez apparaissent ici." },
});

/** The timetable so far, beside the course list. */
export function Chosen() {
  const t = useText(text);
  const language = useLanguage();
  const term = useTerm();
  const { courses } = usePlan();
  if (!term) return null;
  return (
    <aside className={css.chosen}>
      <div className={css.head}>
        <h2>{termName(language, term)}</h2>
        {courses.length > 0 && (
          <span className="mute small">
            <CourseCount />
          </span>
        )}
      </div>
      {courses.length > 0 ? (
        <>
          <SmallWeek />
          <ChosenCourses swap={false} />
          <LinkButton to="/schedule">{t.open}</LinkButton>
        </>
      ) : (
        <div className={`${css.week} ${css.empty}`}>
          <p>{t.empty}</p>
        </div>
      )}
    </aside>
  );
}

/** Only the shape of the week. The list below it has the times. */
function SmallWeek() {
  const term = useTerm();
  const { timetable, snapshots, colors } = usePlan();
  if (!term) return null;
  const slots = classSlots(term, timetable, snapshots);
  const days = daysShown(slots);
  const [from, to] = hoursShown(slots);
  const part = (minutes: number) => `${(100 * minutes) / (to - from)}%`;
  return (
    <div aria-hidden="true" className={css.week}>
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
