import { Link } from "@tanstack/react-router";
import type { Course } from "@uoplan/data";
import { courseSlug } from "@uoplan/data/words";
import { isOffered } from "../../app/courses.ts";
import { school } from "../../app/data.ts";
import { useMovingRows } from "../../app/flight.ts";
import { letter, rating, termName, titleIn } from "../../app/format.ts";
import { useTerm } from "../../app/planner.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { AddCourse } from "../../ui/AddCourse.tsx";
import { toneOf, useFacultyOf } from "../../ui/FacultyIcon.tsx";
import css from "./CourseRow.module.css";

const text = defineText({
  en: {
    average: "Average",
    rating: "Rating",
    away: (term: string) => `Not offered in ${term}`,
  },
  fr: {
    average: "Moyenne",
    rating: "Avis",
    away: (term) => `Pas offert à la session ${term.toLowerCase()}`,
  },
});

interface ListProps {
  courses: readonly Course[];
  /** Whether rows move to their new places when one comes or goes. */
  moves?: boolean;
}

/** Courses one under the other, each in a card with the colour of its faculty. */
export function CourseList({ courses, moves = false }: ListProps) {
  const list = useMovingRows(moves);
  return (
    <ul ref={list} className={`${css.list} ${css.cards}`}>
      {courses.map((course) => (
        <CourseRow key={course.code} course={course} />
      ))}
    </ul>
  );
}

function CourseRow({ course }: { course: Course }) {
  const t = useText(text);
  const language = useLanguage();
  const term = useTerm();
  const faculty = useFacultyOf(course);
  const { code, average, survey } = course;
  return (
    <li className={`${css.row} card toned`} style={toneOf(faculty)}>
      <Link to="/explore/course/$course" params={{ course: courseSlug(code) }} className={css.link}>
        <b>{code}</b>
        <span>{titleIn(language, course)}</span>
        {term && !isOffered(course, term.id) && (
          <span className={css.away}>{t.away(termName(language, term))}</span>
        )}
      </Link>
      {school.has.grades && (
        <Marks
          items={[
            [t.average, average > 0 && letter(average)],
            [t.rating, survey > 0 && `${rating(language, Math.round(survey / 10))} / 5`],
          ]}
        />
      )}
      <div className={css.action}>
        <AddCourse course={course} />
      </div>
    </li>
  );
}

/** Two short values in columns, or in a line of text on a phone. */
export const Marks = ({ items }: { items: [label: string, value: string | false][] }) => (
  <dl className={css.marks}>
    {items.map(([label, value]) => (
      <div key={label} data-empty={!value || undefined}>
        <dt>{label}</dt>
        <dd>{value}</dd>
      </div>
    ))}
  </dl>
);
