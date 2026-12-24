import css from "./AmountRing.module.css";

interface Props {
  done: number;
  planned: number;
  total: number;
  complete: boolean;
}

/** How much of a requirement is done, and lighter what is planned. The words beside it say it too. */
export function AmountRing({ done, planned, total, complete }: Props) {
  const share = (credits: number) => (total > 0 ? Math.min(100, (credits / total) * 100) : 0);
  const arc = (credits: number) => ({ strokeDasharray: `${share(credits)} 200` });
  return (
    <svg
      className={css.ring}
      viewBox="0 0 32 32"
      aria-hidden="true"
      data-complete={complete || undefined}
    >
      <circle cx="16" cy="16" r="12.5" />
      {planned > 0 && (
        <circle
          className={css.planned}
          cx="16"
          cy="16"
          r="12.5"
          pathLength="100"
          style={arc(done + planned)}
        />
      )}
      {done > 0 && (
        <circle className={css.done} cx="16" cy="16" r="12.5" pathLength="100" style={arc(done)} />
      )}
      {complete && <path d="M11 16.5l3.5 3.5 7-7.5" />}
    </svg>
  );
}
