import type { SurveyRow, SurveyTopic, TermId } from "@uoplan/data/schema";
import { useMemo, useRef, useState } from "react";
import { number, rating, shortTerm, termName } from "../app/format.ts";
import { byTerm, topicAverages } from "../app/marks.ts";
import { pastTerm, timeline } from "../app/pastTerm.ts";
import { surveyTopics } from "../app/surveyTopics.ts";
import { defineText, useLanguage, useText } from "../app/text.ts";
import { useClickAway } from "../app/useClickAway.ts";
import css from "./Surveys.module.css";

const text = defineText({
  en: {
    title: "What students say",
    allTerms: "All terms",
    byTerm: "Answers by term",
    note: (count: string) => `Average answers out of 5, from ${count} surveys filled in.`,
    workload: "For workload, 5 is the heaviest.",
  },
  fr: {
    title: "Ce qu’en disent les étudiants",
    allTerms: "Toutes les sessions",
    byTerm: "Réponses par session",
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
  const language = useLanguage();
  const [chosen, setChosen] = useState<TermId | null>(null);
  const [pointed, setPointed] = useState<TermId | null>(null);
  const terms = useMemo(() => averagesByTerm(rows), [rows]);

  const all = new Map(topicAverages(rows));
  const topics = SHOWN.filter((topic) => all.has(topic));
  if (topics.length === 0) return null;
  const term = terms.find(({ id }) => id === (pointed ?? chosen));
  const averages = term?.averages ?? all;
  const answered = term?.answered ?? rows.reduce((sum, row) => sum + row[2], 0);
  const value = (average = 0) => (average > 0 ? rating(language, Math.round(average / 10)) : "–");
  // Said also when there is just one, as it may be long ago.
  const only = terms.length === 1 ? terms[0] : term;
  return (
    <section className="card stack">
      <div className={css.head}>
        <h2>{t.title}</h2>
        <span className="mute small">
          {only ? termName(language, pastTerm(only.id)) : t.allTerms}
        </span>
      </div>
      <Terms
        topics={topics}
        terms={terms}
        shown={term?.id}
        chosen={chosen}
        onChoose={setChosen}
        onPoint={setPointed}
        value={(topic) => value(averages.get(topic))}
      />
      <p className="mute small">
        {t.note(number(language, answered))} {topics.includes("workload") && t.workload}
      </p>
    </section>
  );
}

interface TermAnswers {
  id: TermId;
  averages: ReadonlyMap<SurveyTopic, number>;
  answered: number;
}

const averagesByTerm = (rows: readonly SurveyRow[]): TermAnswers[] =>
  byTerm(rows)
    .map(([id, own]) => ({
      id,
      averages: new Map(topicAverages(own)),
      answered: own.reduce((sum, row) => sum + row[2], 0),
    }))
    .filter(({ averages }) => SHOWN.some((topic) => averages.has(topic)));

interface TermsProps {
  topics: readonly SurveyTopic[];
  terms: readonly TermAnswers[];
  shown?: TermId;
  chosen: TermId | null;
  onChoose: (term: TermId | null) => void;
  /** The term under the pointer. */
  onPoint: (term: TermId | null) => void;
  /** The answer to show beside a question. */
  value: (topic: SurveyTopic) => string;
}

/** Every question with a column for each term, above each other so that a term is one line down. */
function Terms({ topics, terms, shown, chosen, onChoose, onPoint, value }: TermsProps) {
  const t = useText(text);
  const names = useText(surveyTopics);
  const language = useLanguage();
  const buttons = useRef<HTMLDivElement>(null);
  useClickAway(buttons, chosen !== null, () => onChoose(null));
  const slots = timeline().map((id) => ({
    id,
    averages: terms.find((one) => one.id === id)?.averages,
  }));
  return (
    <div className={css.terms} data-picked={shown && ""} onPointerLeave={() => onPoint(null)}>
      {topics.map((topic) => (
        <div key={topic}>
          <div className={css.words}>
            <span>{names[topic]}</span>
            <b>{value(topic)}</b>
          </div>
          <div aria-hidden="true" className={css.columns}>
            {slots.map(({ id, averages }) => {
              const average = averages?.get(topic);
              return (
                <span
                  key={id}
                  data-shown={id === shown || undefined}
                  data-none={!average || undefined}
                >
                  {average && <i style={{ height: `${heightOf(average)}%` }} />}
                </span>
              );
            })}
          </div>
        </div>
      ))}
      <div ref={buttons} role="group" aria-label={t.byTerm} className={css.buttons}>
        {slots.map(({ id, averages }) => (
          <button
            key={id}
            type="button"
            disabled={!averages}
            aria-label={`${termName(language, pastTerm(id))}, ${shortTerm(language, pastTerm(id))}`}
            aria-pressed={id === chosen}
            data-shown={id === shown || undefined}
            onPointerEnter={(event) =>
              event.pointerType === "mouse" && onPoint(averages ? id : null)
            }
            onClick={() => onChoose(id === chosen ? null : id)}
          >
            <span>{shortTerm(language, pastTerm(id))}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Answers go from 1 to 5, here times 100. */
const heightOf = (average: number): number => Math.max(0, (average - 100) / 4);
