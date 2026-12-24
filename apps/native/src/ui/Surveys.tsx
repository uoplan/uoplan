import { number, rating } from "@site/app/format";
import { topicAverages } from "@site/app/marks";
import { surveyTopics } from "@site/app/surveyTopics";
import type { SurveyRow, SurveyTopic } from "@uoplan/data/schema";
import { StyleSheet, View } from "react-native";
import { defineText, useLanguage, useText } from "../state/text";
import { Bar } from "./Bar";
import { Card } from "./Card";
import { Heading, Words } from "./Words";

const text = defineText({
  en: {
    title: "What students say",
    note: (count: string) => `Average answers out of 5, from ${count} surveys filled in.`,
    workload: "For workload, 5 is the heaviest.",
  },
  fr: {
    title: "Ce qu’en disent les étudiants",
    note: (count) => `Réponses moyennes sur 5, d’après ${count} questionnaires remplis.`,
    workload: "Pour la charge de travail, 5 est la plus lourde.",
  },
});

/** The questions about a course worth showing, in this order. */
const SHOWN: SurveyTopic[] = [
  "organized",
  "expectations",
  "clear",
  "feedback",
  "learned",
  "useful",
  "workload",
];

/** A card with the average answers of a course's surveys. Nothing when there are none. */
export function Surveys({ rows }: { rows: readonly SurveyRow[] }) {
  const t = useText(text);
  const names = useText(surveyTopics);
  const language = useLanguage();
  const averages = new Map(topicAverages(rows));
  const topics = SHOWN.filter((topic) => averages.has(topic));
  if (topics.length === 0) return null;
  const filledIn = rows.reduce((sum, [, , answered]) => sum + answered, 0);
  return (
    <Card>
      <Heading>{t.title}</Heading>
      {topics.map((topic) => {
        const average = averages.get(topic) ?? 0;
        return (
          <View key={topic} style={{ gap: 5 }}>
            <View style={styles.words}>
              <Words>{names[topic]}</Words>
              <Words weight={600}>{rating(language, Math.round(average / 10))}</Words>
            </View>
            <Bar share={average / 500} />
          </View>
        );
      })}
      <Words size={14} mute>
        {t.note(number(language, filledIn))} {topics.includes("workload") && t.workload}
      </Words>
    </Card>
  );
}

const styles = StyleSheet.create({
  words: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
});
