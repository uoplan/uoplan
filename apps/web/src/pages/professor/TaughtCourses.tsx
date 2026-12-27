import type { TermId } from "@uoplan/data/schema";
import { useState } from "react";
import { letter, number, termName } from "../../app/format.ts";
import { averageOf, studentsIn } from "../../app/marks.ts";
import { pastTerm } from "../../app/pastTerm.ts";
import { sectionTimes } from "../../app/sections.ts";
import { defineText, plural, useLanguage, useText } from "../../app/text.ts";
import { Histogram } from "../../ui/Histogram.tsx";
import { ShowMore } from "../../ui/ShowMore.tsx";
import { TermStrip } from "../../ui/TermStrip.tsx";
import { CourseCard } from "./CourseCard.tsx";
import css from "./Professor.module.css";
import type { Taught, TaughtCourse } from "./taught.ts";

const text = defineText({
  en: {
    title: "Courses taught",
    average: "Average",
    all: "All terms",
    student: "student",
    students: "students",
  },
  fr: {
    title: "Cours donnés",
    average: "Moyenne",
    all: "Toutes les sessions",
    student: "étudiant",
    students: "étudiants",
  },
});

interface Props {
  taught: Taught;
  /** Too few courses for a row of their own. */
  few: boolean;
}

/** One card for each course, those of the coming terms first. */
export function TaughtCourses({ taught, few }: Props) {
  const t = useText(text);
  const { listed } = taught;
  const courses = taught.courses.toSorted(
    (a, b) => Number(listed.has(b.course.code)) - Number(listed.has(a.course.code)),
  );
  const cards = (shown: readonly TaughtCourse[]) =>
    shown.map((one) => (
      <Card key={one.course.code} {...one} teaching={taught.teaching} fill={few} />
    ));
  if (few) {
    return (
      <>
        <h2 className="hidden">{t.title}</h2>
        {cards(courses)}
      </>
    );
  }
  return (
    <section className="stack">
      <h2>{t.title}</h2>
      <ShowMore total={courses.length} step={9}>
        {(count) => <div className={css.grid}>{cards(courses.slice(0, count))}</div>}
      </ShowMore>
    </section>
  );
}

type CardProps = TaughtCourse &
  Pick<Taught, "teaching"> & {
    /** The grades take the height that a taller card beside it leaves. */
    fill: boolean;
  };

function Card({ course, counts: all, terms: past, teaching, fill }: CardProps) {
  const t = useText(text);
  const language = useLanguage();
  const [chosen, setChosen] = useState<TermId | null>(null);
  const [pointed, setPointed] = useState<TermId | null>(null);
  const shown = past.find(({ term }) => term === (pointed ?? chosen));
  const counts = shown?.counts ?? all;
  const students = studentsIn(counts);
  // Said also when there is just one, as it may be long ago.
  const only = past.length === 1 ? past[0] : shown;
  const terms = teaching.flatMap(({ term, courses }) => {
    const sections = courses.find((c) => c.course.code === course.code)?.sections;
    if (!sections) return [];
    // Of lectures, labs and so on, only the first kind.
    const times = sections
      .filter(({ type }) => type === sections[0].type)
      .map((section) => sectionTimes(language, section));
    return [{ name: termName(language, term), times: [...new Set(times)].slice(0, 4) }];
  });
  return (
    <CourseCard
      course={course}
      aside={
        students > 0 && (
          <span className={css.average}>
            <b>{letter(averageOf(counts))}</b>
            <span className="mute small">{t.average}</span>
          </span>
        )
      }
    >
      {terms.length > 0 && (
        <span className={css.terms}>
          {terms.map(({ name, times }) => (
            <span key={name}>
              <b>{name}</b>
              <span>
                {times.map((time) => (
                  <span key={time}>{time}</span>
                ))}
              </span>
            </span>
          ))}
        </span>
      )}
      {students > 0 && (
        <span className={css.spread}>
          <span>{only ? termName(language, pastTerm(only.term)) : t.all}</span>
          <span className="mute small">
            {number(language, students)} {plural(language, students, t.student, t.students)}
          </span>
        </span>
      )}
      {past.length > 0 && (
        <TermStrip terms={past} chosen={chosen} onChoose={setChosen} onPoint={setPointed} />
      )}
      {students > 0 && (
        <Histogram series={[{ counts }]} within={all} height={84} brief fill={fill} />
      )}
    </CourseCard>
  );
}
