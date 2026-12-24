import { letter, number, percent, rating, termName } from "@site/app/format";
import { passedShare, reachedByMost } from "@site/app/grades";
import { addCounts, averageOf, byTerm, studentsIn, surveyAverage } from "@site/app/marks";
import { pastTerm } from "@site/app/pastTerm";
import type { Course } from "@uoplan/data";
import type { GradeRow, SurveyRow } from "@uoplan/data/schema";
import { useState } from "react";
import { View } from "react-native";
import { defineText, useLanguage, useText } from "../../state/text";
import { Card } from "../../ui/Card";
import { Histogram } from "../../ui/Histogram";
import { Stats } from "../../ui/Marks";
import { Picker } from "../../ui/Picker";
import { Heading } from "../../ui/Words";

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
    <Card>
      <View>
        <Heading>{grade && t.most(grade)}</Heading>
        <Picker
          label={t.term}
          options={[
            ["", t.all],
            ...terms.map(([id]) => [id, termName(language, pastTerm(id))] as const).reverse(),
          ]}
          value={term}
          onChoose={setTerm}
        />
      </View>
      <Histogram key={term} counts={counts} />
      <Stats
        items={[
          [t.average, letter(averageOf(counts))],
          [t.passed, percent(language, passedShare(counts))],
          [t.rating, survey > 0 ? `${rating(language, Math.round(survey / 10))} / 5` : ""],
          [t.students, number(language, studentsIn(counts))],
        ]}
      />
    </Card>
  );
}
