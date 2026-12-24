import type { ReactNode } from "react";
import { Icon } from "../../ui/Icon.tsx";
import type { IconName } from "../../ui/Icon.tsx";
import css from "./Slot.module.css";

interface Props {
  icon: IconName;
  /** Takes up a term that has no courses. */
  large?: boolean;
  onClick: () => void;
  children: ReactNode;
}

/** An empty place under the courses of a term. */
export const Slot = ({ icon, large, onClick, children }: Props) => (
  <button type="button" className={large ? css.large : css.slot} onClick={onClick}>
    {large && <EmptyTerm />}
    <span className={css.words}>
      <Icon name={icon} />
      {children}
    </span>
  </button>
);

/** Three courses that are not there yet. */
export const EmptyTerm = () => (
  <svg className={css.picture} width="92" height="60" viewBox="0 0 92 60" aria-hidden="true">
    <rect x="10" y="2" width="72" height="16" rx="5" fill="var(--c0)" />
    <rect x="10" y="22" width="72" height="16" rx="5" fill="var(--c1)" />
    <rect x="10" y="42" width="72" height="16" rx="5" fill="var(--c3)" />
  </svg>
);
