import type { Course } from "@uoplan/data";
import type { GradeRow, SurveyRow } from "@uoplan/data/schema";
import { useState } from "react";
import { letter, number, percent, rating, termName } from "../../app/format.ts";
import { passedShare, reachedByMost } from "../../app/grades.ts";
import { addCounts, averageOf, byTerm, studentsIn, surveyAverage } from "../../app/marks.ts";
import { pastTerm } from "../../app/pastTerm.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Histogram } from "../../ui/Histogram.tsx";
import { InlineSelect } from "../../ui/InlineSelect.tsx";
import { Stats } from "../../ui/Stats.tsx";
import css from "./CoursePage.module.css";

const text = defineText({
  en: {
    most: (grade: string) =>
      grade === "A+"
        ? "Most students get an A+"
        : `Most students get ${/^[AEF]/.test(grade) ? "an" : "a"} ${grade} or better`,
    term: "Term",
    all: "All terms",
    average: "Average grade",
    passed: "Passed",
    rating: "Student rating",
    students: "Students",
  },
  fr: {
    most: (grade) =>
      grade === "A+" ? "La plupart obtiennent A+" : `La plupart obtiennent ${grade} ou mieux`,
    term: "Session",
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
  const [term, setTerm] = useState("");
  const terms = byTerm(rows).filter(([, list]) => studentsIn(addCounts(list.map((r) => r[2]))) > 0);
  if (terms.length === 0) return null;
  const inTerm = ([id]: GradeRow | SurveyRow) => term === "" || id === term;
  const counts = addCounts(rows.filter(inTerm).map((row) => row[2]));
  const grade = reachedByMost(counts);
  const survey = term === "" ? course.survey : surveyAverage(surveys.filter(inTerm));
  return (
    <section className={`card ${css.grades}`}>
      <div className={css.cardHead}>
        <h2>{grade && t.most(grade)}</h2>
        <InlineSelect label={t.term} value={term} onChoose={setTerm}>
          <option value="">{t.all}</option>
          {terms.toReversed().map(([id]) => (
            <option key={id} value={id}>
              {termName(language, pastTerm(id))}
            </option>
          ))}
        </InlineSelect>
      </div>
      <Histogram series={[{ counts }]} />
      <Stats
        items={[
          [t.average, letter(averageOf(counts))],
          [t.passed, percent(language, passedShare(counts))],
          [t.rating, survey > 0 ? `${rating(language, Math.round(survey / 10))} / 5` : ""],
          [t.students, number(language, studentsIn(counts))],
        ]}
      />
    </section>
  );
}
