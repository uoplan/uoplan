import { useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { defineText, useText } from "../app/text.ts";
import { scaleSteps, smoothPath } from "./curve.ts";
import css from "./LineChart.module.css";

const text = defineText({
  en: {
    table: "Show as a table",
    term: "Term",
    summary: (from: string, to: string) => `Line chart from ${from} to ${to}. A table follows.`,
  },
  fr: {
    table: "Afficher sous forme de tableau",
    term: "Session",
    summary: (from, to) => `Graphique linéaire, de ${from} à ${to}. Un tableau suit.`,
  },
});

export interface Point {
  /** Position in years: 2020.67 is the fall of 2020. */
  at: number;
  /** "Fall 2020" */
  name: string;
  value: number;
}

interface Props {
  /** What the values are, for the table. */
  label: string;
  /** At least two, oldest first. */
  points: readonly Point[];
  /** The highest value there can be. */
  most: number;
  show: (value: number) => string;
  height?: number;
}

/** Drawn 1000 wide and stretched to fit; words and dots are placed over it in per cent. */
const WIDTH = 1000;

export function LineChart({ label, points, most, show, height = 240 }: Props) {
  const t = useText(text);
  const [hovered, setHovered] = useState<number | null>(null);
  const steps = scaleSteps(
    points.map((p) => p.value),
    most,
  );
  const [low, high] = [steps[0], steps[steps.length - 1]];
  const [from, to] = [points[0].at, points[points.length - 1].at];
  const x = (at: number) => (at - from) / (to - from);
  const y = (value: number) => (high - value) / (high - low);
  const place = ({ at, value }: Point): CSSProperties => ({
    left: `${100 * x(at)}%`,
    top: `${100 * y(value)}%`,
  });
  const years = Array.from(
    { length: Math.floor(to) - Math.ceil(from) + 1 },
    (_, i) => Math.ceil(from) + i,
  );

  const last = points[points.length - 1];
  const falling = last.value < points[points.length - 2].value;
  const top = points.reduce((best, p) => (p.value > best.value ? p : best));
  // Two labels side by side would cover each other.
  const marked = x(last.at) - x(top.at) > 0.12 ? [top, last] : [last];
  const active = hovered === null ? undefined : points[hovered];

  const follow = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const at = from + ((event.clientX - box.left) / box.width) * (to - from);
    const gaps = points.map((p) => Math.abs(p.at - at));
    setHovered(gaps.indexOf(Math.min(...gaps)));
  };

  return (
    <figure className={css.chart}>
      <div className={css.frame} style={{ height }}>
        <div className={css.steps} aria-hidden="true">
          {steps.map((step) => (
            <span key={step} style={{ top: `${100 * y(step)}%` }}>
              {step}
            </span>
          ))}
        </div>
        <div className={css.plot} onPointerMove={follow} onPointerLeave={() => setHovered(null)}>
          <svg
            role="img"
            aria-label={t.summary(points[0].name, last.name)}
            viewBox={`0 0 ${WIDTH} ${height}`}
            preserveAspectRatio="none"
          >
            {steps.map((step) => (
              <path key={step} className={css.grid} d={`M0 ${y(step) * height}H${WIDTH}`} />
            ))}
            <path
              className={css.line}
              d={smoothPath(points.map((p) => ({ x: x(p.at) * WIDTH, y: y(p.value) * height })))}
            />
          </svg>
          <div aria-hidden="true">
            {marked.map((p) => (
              <span key={p.at} className={css.dot} style={place(p)}>
                {!active && (
                  <b
                    data-end={x(p.at) > 0.95 || undefined}
                    // A line coming down would cross a label above the dot.
                    data-under={(p === last && falling) || undefined}
                  >
                    {show(p.value)}
                  </b>
                )}
              </span>
            ))}
            {active && (
              <>
                <span className={css.cross} style={{ left: `${100 * x(active.at)}%` }} />
                <span className={css.dot} style={place(active)} />
                <span
                  className={css.tip}
                  style={{
                    left: `${100 * x(active.at)}%`,
                    // Kept inside the chart at both ends.
                    transform: `translateX(${-100 * x(active.at)}%)`,
                  }}
                >
                  <b>{show(active.value)}</b> {active.name}
                </span>
              </>
            )}
            {years.map((year, i) => (
              <span
                key={year}
                className={css.year}
                data-minor={(years.length > 6 && i % 2 === 1) || undefined}
                style={{ left: `${100 * x(year)}%` }}
              >
                {year}
              </span>
            ))}
          </div>
        </div>
      </div>
      <details>
        <summary>{t.table}</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">{t.term}</th>
              <th scope="col">{label}</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.at}>
                <th scope="row">{p.name}</th>
                <td>{show(p.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
