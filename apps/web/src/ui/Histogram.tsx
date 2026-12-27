import { LETTERS } from "@uoplan/data/schema";
import type { CSSProperties } from "react";
import { percent } from "../app/format.ts";
import { bandOf } from "../app/grades.ts";
import { defineText, useLanguage, useText } from "../app/text.ts";
import css from "./Histogram.module.css";

const text = defineText({
  en: { label: "Share of students by grade" },
  fr: { label: "Part des étudiants par note" },
});

export interface GradeSeries {
  /** Named in the description, needed when there are two. */
  name?: string;
  /** Students by letter, in the order of `LETTERS`. */
  counts: readonly number[];
}

interface Props {
  /** One, or two to compare side by side. */
  series: readonly GradeSeries[];
  /** Of the tallest bar, in pixels. Shorter on a phone. */
  height?: number;
  /** For a small chart: names only the lowest and highest grade. */
  brief?: boolean;
  /** All the grades `series` is a part of, so that it has the same bars as its other parts. */
  within?: readonly number[];
  /** Grows with the card around it, but not below `height`. */
  fill?: boolean;
}

/** Worst grade first, as people read from low to high. */
const ORDER = LETTERS.map((letter, i) => ({ letter, i })).toReversed();

/** How grades were spread, as shares, so that courses of any size compare. */
export function Histogram({ series, height = 170, brief, within, fill }: Props) {
  const t = useText(text);
  const language = useLanguage();
  const shares = series.map(({ counts }) => {
    const total = counts.reduce((a, b) => a + b, 0) || 1;
    return counts.map((count) => count / total);
  });
  const top = Math.max(...shares.flat(), 0.01);
  const peak = shares[0].indexOf(Math.max(...shares[0]));
  // An E is rare enough that most courses never had one.
  const columns = ORDER.filter(
    ({ letter, i }) => letter !== "E" || [within, ...shares].some((s) => s && s[i] > 0),
  );
  const spoken = series.map(({ name }, s) => {
    const all = columns.map(({ letter, i }) => `${letter} ${percent(language, shares[s][i])}`);
    return `${name ? `${name}: ` : ""}${all.join(", ")}`;
  });
  return (
    <div
      role="img"
      aria-label={`${t.label}. ${spoken.join(". ")}`}
      className={css.chart}
      data-brief={brief || undefined}
      data-fill={fill || undefined}
      data-pair={series.length > 1 || undefined}
      style={{ "--height": `${height}px` } as CSSProperties}
      // Focus shows every value, as the pointer does one by one.
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={brief ? undefined : 0}
    >
      {columns.map(({ letter, i }) => (
        <div
          key={letter}
          className={css.grade}
          data-peak={i === peak || undefined}
          data-band={bandOf(letter)}
        >
          <span className={css.bars}>
            <span
              className={css.value}
              style={{ bottom: `${(Math.max(...shares.map((share) => share[i])) / top) * 100}%` }}
            >
              {shares.map((share, s) => (
                <span key={s}>{percent(language, share[i])}</span>
              ))}
            </span>
            {shares.map((share, s) => (
              <i key={s} style={{ height: `${(share[i] / top) * 100}%` }} />
            ))}
          </span>
          <span className={css.letter}>{letter}</span>
        </div>
      ))}
    </div>
  );
}
