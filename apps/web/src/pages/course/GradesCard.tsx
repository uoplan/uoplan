import type { Course } from "@uoplan/data";
import type { GradeRow, SurveyRow, TermId } from "@uoplan/data/schema";
import { useMemo, useState } from "react";
import { letter, number, percent, rating, termName } from "../../app/format.ts";
import { passedShare, reachedByMost } from "../../app/grades.ts";
import { addCounts, averageOf, studentsIn, surveyAverage, termGrades } from "../../app/marks.ts";
import { pastTerm } from "../../app/pastTerm.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Histogram } from "../../ui/Histogram.tsx";
import { Stats } from "../../ui/Stats.tsx";
import { TermStrip } from "../../ui/TermStrip.tsx";
import css from "./CoursePage.module.css";

const text = defineText({
  en: {
    most: (grade: string) =>
      grade === "A+"
        ? "Most students get an A+"
        : `Most students get ${/^[AEF]/.test(grade) ? "an" : "a"} ${grade} or better`,
    all: "All terms",
    average: "Average grade",
    passed: "Passed",
    rating: "Student rating",
    students: "Students",
  },
  fr: {
    most: (grade) =>
      grade === "A+" ? "La plupart obtiennent A+" : `La plupart obtiennent ${grade} ou mieux`,
    all: "Toutes les sessions",
    average: "Note moyenne",
    passed: "Réussite",
    rating: "Avis des étudiants",
    students: "Étudiants",
  },
});

interface Props {
  course: Course;
  rows?: readonly GradeRow[];
  surveys?: readonly SurveyRow[];
}

/** How the grades of a course were spread, over all terms or in one. */
export function GradesCard({ course, rows = [], surveys = [] }: Props) {
  const t = useText(text);
  const language = useLanguage();
  const [chosen, setChosen] = useState<TermId | null>(null);
  const [pointed, setPointed] = useState<TermId | null>(null);
  const terms = useMemo(() => termGrades(rows), [rows]);
  if (terms.length === 0) return null;
  const all = addCounts(terms.map((one) => one.counts));
  const shown = terms.find(({ term }) => term === (pointed ?? chosen));
  // Said also when there is just one, as it may be long ago.
  const only = terms.length === 1 ? terms[0] : shown;
  const counts = shown?.counts ?? all;
  const grade = reachedByMost(counts);
  const survey = shown ? surveyAverage(surveys.filter(([id]) => id === shown.term)) : course.survey;
  // Keeps its place in a term without surveys, so that nothing moves.
  const none = course.survey > 0 ? "–" : "";
  return (
    <section className={`card ${css.grades}`}>
      <div className={css.cardHead}>
        <h2>{grade && t.most(grade)}</h2>
        <span className="mute small">{only ? termName(language, pastTerm(only.term)) : t.all}</span>
      </div>
      <TermStrip terms={terms} chosen={chosen} onChoose={setChosen} onPoint={setPointed} />
      <Histogram series={[{ counts }]} within={all} />
      <Stats
        items={[
          [t.average, letter(averageOf(counts))],
          [t.passed, percent(language, passedShare(counts))],
          [t.rating, survey > 0 ? `${rating(language, Math.round(survey / 10))} / 5` : none],
          [t.students, number(language, studentsIn(counts))],
        ]}
      />
    </section>
  );
}
