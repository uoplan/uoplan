import { rating, termName } from "@site/app/format";
import { byTerm, surveyAverage } from "@site/app/marks";
import { pastTerm, termPosition } from "@site/app/pastTerm";
import type { SurveyRow } from "@uoplan/data/schema";
import { View } from "react-native";
import { defineText, useLanguage, useText } from "../../state/text";
import { Card } from "../../ui/Card";
import { LineChart } from "../../ui/LineChart";
import { Surveys } from "../../ui/Surveys";
import { Heading, Words } from "../../ui/Words";

const text = defineText({
  en: { title: "Student evaluations over time", label: "Average, out of 5" },
  fr: { title: "Évaluations des étudiants au fil du temps", label: "Moyenne sur 5" },
});

/** What students answered in the course surveys, by term and by topic. */
export function Evaluations({ surveys }: { surveys: readonly SurveyRow[] }) {
  const t = useText(text);
  const language = useLanguage();
  const points = byTerm(surveys).flatMap(([term, rows]) => {
    const average = surveyAverage(rows);
    const name = termName(language, pastTerm(term));
    return average > 0 ? [{ at: termPosition(term), name, value: average / 100 }] : [];
  });
  return (
    <>
      {points.length > 2 && (
        <Card>
          <View>
            <Heading>{t.title}</Heading>
            <Words size={14} mute>
              {t.label}
            </Words>
          </View>
          <LineChart
            points={points}
            most={5}
            show={(value) => rating(language, Math.round(value * 10))}
          />
        </Card>
      )}
      <Surveys rows={surveys} />
    </>
  );
}
