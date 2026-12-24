import type { SurveyRow } from "@uoplan/data/schema";
import { rating, termName } from "../../app/format.ts";
import { byTerm, surveyAverage } from "../../app/marks.ts";
import { pastTerm, termPosition } from "../../app/pastTerm.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { LineChart } from "../../ui/LineChart.tsx";
import { Surveys } from "../../ui/Surveys.tsx";
import css from "./Professor.module.css";

const text = defineText({
  en: { title: "Student evaluations over time", label: "Average, out of 5" },
  fr: { title: "Évaluations des étudiants au fil du temps", label: "Moyenne sur 5" },
});

/** What students answered in the course surveys, by term and by topic. */
export function Evaluations({ surveys }: { surveys: readonly SurveyRow[] }) {
  const t = useText(text);
  const language = useLanguage();
  if (surveys.length === 0) return null;
  const points = byTerm(surveys).flatMap(([term, rows]) => {
    const average = surveyAverage(rows);
    const name = termName(language, pastTerm(term));
    return average > 0 ? [{ at: termPosition(term), name, value: average / 100 }] : [];
  });
  return (
    <div className={css.pair}>
      {points.length > 2 && (
        <section className="card">
          <h2>{t.title}</h2>
          <p className="mute small">{t.label}</p>
          <LineChart
            label={t.label}
            points={points}
            most={5}
            show={(value) => rating(language, Math.round(value * 10))}
          />
        </section>
      )}
      <Surveys rows={surveys} />
    </div>
  );
}
