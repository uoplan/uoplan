import { useSearch } from "@tanstack/react-router";
import { termName } from "../../app/format.ts";
import { useTitle } from "../../app/Page.tsx";
import { usePlan, useTerm } from "../../app/planner.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Board } from "./Board.tsx";
import { CoursePanel } from "./CoursePanel.tsx";
import { PhoneCourses } from "./PhoneCourses.tsx";
import { Preferences } from "./Preferences.tsx";
import { SharedTimetable } from "./SharedTimetable.tsx";
import { closeSide, useSide } from "./side.ts";
import { Sidebar } from "./Sidebar.tsx";
import { Start } from "./Start.tsx";
import { SwapPanel } from "./SwapPanel.tsx";
import css from "./Timetable.module.css";

const text = defineText({ en: { title: "Timetable" }, fr: { title: "Horaire" } });

export function Timetable() {
  const { t: shared } = useSearch({ strict: false }) as { t?: string };
  return shared ? <SharedTimetable code={shared} /> : <MyTimetable />;
}

function MyTimetable() {
  const t = useText(text);
  const language = useLanguage();
  const plan = usePlan();
  const term = useTerm();
  const hasBlocks = plan.blocked.length > 0;
  const opened = useSide((s) => s.side);
  // Undoing can take away the course that is open.
  const side = opened && "code" in opened && !plan.courses.includes(opened.code) ? null : opened;
  useTitle(term ? `${t.title}, ${termName(language, term)}` : t.title);
  if (plan.courses.length === 0 && !hasBlocks) return <Start />;
  return (
    <div className={css.timetable}>
      {side && (
        // Escape and the button in the panel close it too.
        // oxlint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events
        <div className={css.shade} aria-hidden="true" onClick={closeSide} />
      )}
      <aside className={side ? css.panel : css.side}>
        {side?.show === "preferences" && <Preferences />}
        {side?.show === "course" && <CoursePanel key={side.code} code={side.code} />}
        {side?.show === "swap" && <SwapPanel key={side.code} code={side.code} />}
        {!side && <Sidebar />}
      </aside>
      <Board />
      <PhoneCourses />
    </div>
  );
}
