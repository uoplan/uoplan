import { useSearch } from "@tanstack/react-router";
import { termName } from "../../app/format.ts";
import { useTitle } from "../../app/Page.tsx";
import { usePlannedCourses } from "../../app/planned.ts";
import { usePhone } from "../../app/media.ts";
import { usePlan, useTerm } from "../../app/planner.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Board } from "./Board.tsx";
import { CourseSheet } from "./CourseCard.tsx";
import { PhoneCourses } from "./PhoneCourses.tsx";
import { Preferences } from "./Preferences.tsx";
import { SharedTimetable } from "./SharedTimetable.tsx";
import { closeSide, useSide } from "./side.ts";
import { Sidebar } from "./Sidebar.tsx";
import css from "./Timetable.module.css";

const text = defineText({ en: { title: "Timetable" }, fr: { title: "Horaire" } });

export function Timetable() {
  const { t: shared } = useSearch({ strict: false }) as { t?: string };
  return shared ? <SharedTimetable code={shared} /> : <MyTimetable />;
}

function MyTimetable() {
  usePlannedCourses();
  const t = useText(text);
  const language = useLanguage();
  const plan = usePlan();
  const term = useTerm();
  const isPhone = usePhone();
  const opened = useSide((s) => s.side);
  // Undoing can take away the course that is open.
  const side = opened && "code" in opened && !plan.courses.includes(opened.code) ? null : opened;
  const course = side && "code" in side ? side : null;
  useTitle(term ? `${t.title}, ${termName(language, term)}` : t.title);
  return (
    <div className={css.timetable}>
      {side && (
        // Escape and the button in the panel close it too.
        // oxlint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events
        <div id="shade" className={css.shade} aria-hidden="true" onClick={closeSide} />
      )}
      <aside
        id="side"
        className={side && (isPhone || !course) ? `${css.panel} quiet-bar` : css.side}
      >
        {side?.show === "preferences" && <Preferences />}
        {isPhone && course && <CourseSheet side={course} />}
        {!isPhone && side?.show !== "preferences" && <Sidebar open={course} />}
      </aside>
      <Board />
      <PhoneCourses />
    </div>
  );
}
