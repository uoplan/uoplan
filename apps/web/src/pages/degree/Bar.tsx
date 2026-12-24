import css from "./Bar.module.css";

interface Props {
  done: number;
  planned: number;
  total: number;
  /** Read out instead of the bar. Without it, the words beside the bar say enough. */
  label?: string;
  thick?: boolean;
}

/** How much is done, and lighter what is planned. */
export function Bar({ done, planned, total, label, thick }: Props) {
  const share = (credits: number) => `${total > 0 ? Math.min(100, (credits / total) * 100) : 0}%`;
  return (
    <div
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      className={`${css.bar} ${thick ? css.thick : ""}`}
    >
      <div className={css.planned} style={{ width: share(done + planned) }} />
      <div className={css.done} style={{ width: share(done) }} />
    </div>
  );
}
