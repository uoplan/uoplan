import type { Centi } from "@uoplan/data/schema";
import type { ReactNode } from "react";
import { rating } from "../../app/format.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { BarList } from "../../ui/BarList.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import css from "./Trends.module.css";

const text = defineText({
  en: { highest: "Highest averages", lowest: "Lowest averages" },
  fr: { highest: "Moyennes les plus élevées", lowest: "Moyennes les plus basses" },
});

interface Entry {
  key: string;
  name: ReactNode;
  average: Centi;
}

interface Props {
  highest: readonly Entry[];
  lowest: readonly Entry[];
  loading: boolean;
}

/** Two cards side by side with the ends of a ranking. */
export function Extremes({ highest, lowest, loading }: Props) {
  const t = useText(text);
  const language = useLanguage();
  if (!loading && highest.length === 0) return null;
  const cards = [
    [t.highest, highest],
    [t.lowest, lowest],
  ] as const;
  return (
    <div className={css.pair}>
      {cards.map(([title, entries]) => (
        <section key={title} className="card stack">
          <h2>{title}</h2>
          {loading ? (
            <Skeleton height={176} />
          ) : (
            <BarList
              max={10}
              bars={entries.map(({ key, name, average }) => ({
                key,
                name,
                value: average / 100,
                shown: rating(language, Math.round(average / 10)),
              }))}
            />
          )}
        </section>
      ))}
    </div>
  );
}
