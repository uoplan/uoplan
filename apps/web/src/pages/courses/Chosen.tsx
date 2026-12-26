import type { ReactNode } from "react";
import { termName } from "../../app/format.ts";
import { usePlan, useTerm } from "../../app/planner.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { LinkButton } from "../../ui/Button.tsx";
import { Fold } from "../../ui/Fold.tsx";
import { SmallWeek } from "../../ui/SmallWeek.tsx";
import { ChosenCourses, CourseCount } from "../timetable/Sidebar.tsx";
import css from "./Chosen.module.css";

const text = defineText({
  en: { open: "Open timetable", empty: "No courses yet" },
  fr: { open: "Ouvrir l’horaire", empty: "Aucun cours" },
});

interface Props {
  /** One card among others, which is not there without courses. */
  isCard?: boolean;
}

/** The timetable so far, beside the course list. */
export function Chosen({ isCard = false }: Props) {
  const t = useText(text);
  const language = useLanguage();
  const term = useTerm();
  const { courses } = usePlan();
  if (!term) return null;
  return (
    <aside id="chosen" className={`${css.chosen} ${isCard ? css.card : css.alone}`}>
      <div className={css.head}>
        <h2>{termName(language, term)}</h2>
        {courses.length > 0 && (
          <span className="mute small">
            <CourseCount />
          </span>
        )}
      </div>
      {/* A card without courses is on its way out. */}
      {courses.length > 0 || isCard ? (
        <>
          <SmallWeek className={css.week} />
          <ChosenCourses swap={false} />
          <LinkButton to="/schedule" look={isCard ? "plain" : "primary"} className={css.open}>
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

const useHasCourses = (): boolean => usePlan().courses.length > 0;

/**
 * The timetable in the side column of a page, from its first course on. It is the first
 * card there, or the last, which then stays in view.
 */
export const SideTimetable = ({ isFirst = false }: { isFirst?: boolean }) => (
  <Fold
    open={useHasCourses()}
    gap="20px"
    isFirst={isFirst}
    className={`${css.side} ${isFirst ? "" : css.last}`}
  >
    <Chosen isCard />
  </Fold>
);

/** Gives a page without a side column one for the timetable, while there is one. */
export const BesideTimetable = ({ children }: { children: ReactNode }) => (
  <div className={css.beside} data-open={useHasCourses() || undefined}>
    <div>{children}</div>
    <div>
      <SideTimetable />
    </div>
  </div>
);
