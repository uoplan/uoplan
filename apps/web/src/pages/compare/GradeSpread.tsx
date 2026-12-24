import { letter } from "../../app/format.ts";
import { averageOf, studentsIn } from "../../app/marks.ts";
import { defineText, useText } from "../../app/text.ts";
import { Histogram } from "../../ui/Histogram.tsx";
import css from "./Compare.module.css";

const text = defineText({
  en: { title: "Grades", average: "average" },
  fr: { title: "Notes", average: "en moyenne" },
});

interface Props {
  items: readonly { name: string; counts: readonly number[] }[];
}

/** Two spreads of grades share a chart. More would be hard to tell apart, so each gets its own. */
export function GradeSpread({ items }: Props) {
  const t = useText(text);
  const graded = items.filter(({ counts }) => studentsIn(counts) > 0);
  if (graded.length === 0) return null;
  const isPair = graded.length === 2;
  return (
    <section className={`card ${css.chart}`}>
      <h2 className="hidden">{t.title}</h2>
      {isPair ? (
        <>
          <ul className={css.legend}>
            {graded.map(({ name }) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
          <Histogram series={graded} height={220} fill />
        </>
      ) : (
        <ul className={css.spreads}>
          {graded.map(({ name, counts }) => (
            <li key={name}>
              <p>
                <b>{name}</b>{" "}
                <span className="mute">
                  {letter(averageOf(counts))} {t.average}
                </span>
              </p>
              <Histogram series={[{ counts }]} height={graded.length === 1 ? 190 : 96} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
