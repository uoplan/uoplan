import { termName } from "../../app/format.ts";
import { usePlan, useTerm } from "../../app/planner.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { LinkButton } from "../../ui/Button.tsx";
import { SmallWeek } from "../../ui/SmallWeek.tsx";
import { ChosenCourses, CourseCount } from "../timetable/Sidebar.tsx";
import css from "./Chosen.module.css";

const text = defineText({
  en: { open: "Open timetable", empty: "No courses yet" },
  fr: { open: "Ouvrir l’horaire", empty: "Aucun cours" },
});

/** The timetable so far, beside the course list. */
export function Chosen() {
  const t = useText(text);
  const language = useLanguage();
  const term = useTerm();
  const { courses } = usePlan();
  if (!term) return null;
  return (
    <aside id="chosen" className={css.chosen}>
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
          <SmallWeek className={css.week} />
          <ChosenCourses swap={false} />
          <LinkButton to="/schedule" look="primary" className={css.open}>
            {t.open}
          </LinkButton>
        </>
      ) : (
        <div className={css.empty}>
          <p>{t.empty}</p>
        </div>
      )}
    </aside>
  );
}
