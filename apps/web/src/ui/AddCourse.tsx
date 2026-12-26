import type { Course } from "@uoplan/data";
import { isOffered } from "../app/courses.ts";
import { flyToTimetable } from "../app/flight.ts";
import { termName } from "../app/format.ts";
import { planner, usePlan, useTerm } from "../app/planner.ts";
import { defineText, useLanguage, useText } from "../app/text.ts";
import css from "./AddCourse.module.css";
import { Button, IconButton } from "./Button.tsx";
import { Icon } from "./Icon.tsx";

const text = defineText({
  en: {
    addLong: "Add to timetable",
    addedLong: "In your timetable",
    addName: (code: string) => `Add ${code} to your timetable`,
    removeName: (code: string) => `${code} is in your timetable. Remove it`,
    away: (term: string) => `Not offered in ${term}`,
  },
  fr: {
    addLong: "Ajouter à l’horaire",
    addedLong: "Dans votre horaire",
    addName: (code) => `Ajouter ${code} à votre horaire`,
    removeName: (code) => `${code} est dans votre horaire. Le retirer`,
    away: (term) => `Pas offert à la session ${term.toLowerCase()}`,
  },
});

/** Adds a course to the timetable, or removes it, at the end of a row. */
export function AddCourse({ course }: { course: Course }) {
  const t = useText(text);
  const { courses, colors } = usePlan();
  const term = useTerm();
  const { code } = course;
  if (courses.includes(code)) {
    const color = `var(--c${colors[code]})`;
    return (
      <IconButton
        icon="calendarCheck"
        size={24}
        label={t.removeName(code)}
        className={css.small}
        style={{ background: color, borderColor: color, color: `var(--c${colors[code]}-ink)` }}
        onClick={() => void planner.remove(code)}
      />
    );
  }
  if (!isOffered(course, term?.id ?? null)) return null;
  return (
    <IconButton
      icon="calendarPlus"
      size={24}
      label={t.addName(code)}
      className={css.small}
      onClick={(event) => {
        // The row under it moves up, so a double click would also add that one.
        if (event.detail > 1) return;
        flyToTimetable(code, event.currentTarget.closest("li"), () => void planner.add(code));
      }}
    />
  );
}

/** The same for a course's own page. On a phone it floats above the tabs. */
export function AddCourseLarge({ course }: { course: Course }) {
  const t = useText(text);
  const language = useLanguage();
  const { courses } = usePlan();
  const term = useTerm();
  const { code } = course;
  if (courses.includes(code)) {
    return (
      <Button
        className={`${css.large} ${css.chosen}`}
        aria-label={t.removeName(code)}
        onClick={() => void planner.remove(code)}
      >
        <Icon name="calendarCheck" size={22} />
        {t.addedLong}
      </Button>
    );
  }
  // The page already says so of a course that no term has.
  if (!term || course.terms.length === 0) return null;
  if (!isOffered(course, term.id)) {
    return <p className="mute">{t.away(termName(language, term))}</p>;
  }
  return (
    <Button look="primary" className={css.large} onClick={() => void planner.add(code)}>
      <Icon name="calendarPlus" size={22} />
      {t.addLong}
    </Button>
  );
}
