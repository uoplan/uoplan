import { rating, termName } from "../../app/format.ts";
import { pastTerm, termPosition } from "../../app/pastTerm.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { scaleSteps } from "../../ui/curve.ts";
import { LineChart } from "../../ui/LineChart.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import type { TermAverage } from "./averages.ts";
import css from "./Trends.module.css";

const text = defineText({
  en: {
    title: "Average grade point, out of 10",
    label: "Average",
    scale: (from: number) => `Scale starts at ${from}`,
    few: "There are too few grades here to draw a chart.",
  },
  fr: {
    title: "Moyenne des notes, sur 10",
    label: "Moyenne",
    scale: (from) => `L’échelle commence à ${from}`,
    few: "Il y a trop peu de notes pour tracer un graphique.",
  },
});

const HIGHEST = 10;

interface Props {
  /** Absent while loading. */
  averages: readonly TermAverage[] | undefined;
  height?: number;
  /** What there is to see in it. */
  note?: string;
}

/** A card with average grades over the years. */
export function GradeChart({ averages, height = 240, note }: Props) {
  const t = useText(text);
  const language = useLanguage();
  const points = averages?.map(({ term, average }) => ({
    at: termPosition(term),
    name: termName(language, pastTerm(term)),
    value: average / 100,
  }));
  const enough = points && points.length > 1;
  return (
    <section className="card">
      <div className={css.title}>
        <h2>{t.title}</h2>
        {enough && (
          <span className="mute small">
            {t.scale(
              scaleSteps(
                points.map((p) => p.value),
                HIGHEST,
              )[0],
            )}
          </span>
        )}
      </div>
      {note && <p>{note}</p>}
      {!points && (
        <div className={css.loading}>
          <Skeleton height={height} />
        </div>
      )}
      {points && !enough && <p className="mute">{t.few}</p>}
      {enough && (
        <LineChart
          label={t.label}
          points={points}
          most={HIGHEST}
          show={(value) => rating(language, Math.round(value * 10))}
          height={height}
        />
      )}
    </section>
  );
}
