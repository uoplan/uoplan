import type { ReactNode } from "react";
import css from "./PageHead.module.css";

interface Props {
  title: string;
  /** List items, side by side under the title. */
  facts: ReactNode;
  /** At the right, or below when there is no room. */
  action?: ReactNode;
}

/** The top of a page about one thing. */
export const PageHead = ({ title, facts, action }: Props) => (
  <header className={css.head}>
    <div className="grow stack">
      <h1>{title}</h1>
      <ul className={css.facts}>{facts}</ul>
    </div>
    {action}
  </header>
);
