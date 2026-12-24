import type { ReactNode } from "react";
import css from "./Bar.module.css";

interface Props {
  label: ReactNode;
  /** The value in words, at the end of the line. */
  value: string;
  /** How much of the bar is filled, from 0 to 1. */
  share: number;
}

/** A line of text with a bar under it. The text says all the bar does. */
export const Bar = ({ label, value, share }: Props) => (
  <div>
    <div className={css.words}>
      <span>{label}</span>
      <b>{value}</b>
    </div>
    <div aria-hidden="true" className={css.track}>
      <div style={{ width: `${Math.min(1, Math.max(0, share)) * 100}%` }} />
    </div>
  </div>
);
