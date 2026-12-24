import css from "./Ring.module.css";

/** Each course: its colour, and how much of the ring it takes. */
const PARTS = [0, 1, 2, 3, 4, 5];
const PART = 100 / 9;

/** The credits of a degree: some are done, and the rest is open. */
export const Ring = ({ busy }: { busy?: boolean }) => (
  <svg id="ring" className={css.ring} viewBox="0 0 120 120" aria-hidden="true">
    <circle className={css.open} cx="60" cy="60" r="50" />
    <g className={busy ? css.busy : undefined}>
      {PARTS.map((color) => (
        <circle
          key={color}
          cx="60"
          cy="60"
          r="50"
          pathLength="100"
          className={css.part}
          stroke={`var(--c${color}-ring)`}
          strokeDasharray={`${PART - 5} 100`}
          style={{ rotate: `${color * PART * 3.6 - 83}deg`, animationDelay: `${color * 0.12}s` }}
        />
      ))}
    </g>
    <g className={css.cap}>
      <path d="M60 42l27 12-27 12-27-12z" />
      <path d="M45 60v12c0 4 7 7 15 7s15-3 15-7V60" />
      <path className={css.tassel} d="M87 54v17" />
    </g>
  </svg>
);
