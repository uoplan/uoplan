import type { SurveyRow, SurveyTopic } from "@uoplan/data/schema";
import { number, rating } from "../app/format.ts";
import { topicAverages } from "../app/marks.ts";
import { surveyTopics } from "../app/surveyTopics.ts";
import { defineText, useLanguage, useText } from "../app/text.ts";
import { Bar } from "./Bar.tsx";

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
    <section className="card stack">
      <h2>{t.title}</h2>
      {topics.map((topic) => {
        const average = averages.get(topic) ?? 0;
        return (
          <Bar
            key={topic}
            label={names[topic]}
            value={rating(language, Math.round(average / 10))}
            share={average / 500}
          />
        );
      })}
      <p className="mute small">
        {t.note(number(language, filledIn))} {topics.includes("workload") && t.workload}
      </p>
    </section>
  );
}
