import type { Course } from "@uoplan/data";
import { school } from "../app/data.ts";
import { letter, rating } from "../app/format.ts";
import { bandOf } from "../app/grades.ts";
import { defineText, useLanguage, useText } from "../app/text.ts";
import css from "./CourseFacts.module.css";

const text = defineText({
  en: { average: "average", rated: "rated" },
  fr: { average: "en moyenne", rated: "avis" },
});

/** The average grade, with its colour, and what students thought. Empty when neither is known. */
export function CourseFacts({ course: { average, survey } }: { course: Course }) {
  const t = useText(text);
  const language = useLanguage();
  if (!school.has.grades || (average === 0 && survey === 0)) return null;
  const grade = letter(average);
  return (
    <span className={css.facts}>
      {average > 0 && (
        <span data-band={bandOf(grade)}>
          <b>{grade}</b> {t.average}
        </span>
      )}
      {survey > 0 && (
        <span>
          {t.rated} <b>{rating(language, Math.round(survey / 10))} / 5</b>
        </span>
      )}
    </span>
  );
}
