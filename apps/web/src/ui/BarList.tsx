import type { ReactNode } from "react";
import css from "./BarList.module.css";

export interface Bar {
  key: string;
  name: ReactNode;
  value: number;
  /** The value as people read it. */
  shown: string;
}

/** Amounts as bars, one per line. Readers get the names and numbers. */
export const BarList = ({ bars, max }: { bars: readonly Bar[]; max: number }) => (
  <ul className={css.bars}>
    {bars.map(({ key, name, value, shown }) => (
      <li key={key}>
        <span className={css.name}>{name}</span>
        <span className={css.track} aria-hidden="true">
          <span style={{ width: `${(100 * value) / max}%` }} />
        </span>
        <b>{shown}</b>
      </li>
    ))}
  </ul>
);
