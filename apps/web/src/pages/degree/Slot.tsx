import type { ReactNode } from "react";
import { Icon } from "../../ui/Icon.tsx";
import type { IconName } from "../../ui/Icon.tsx";
import css from "./Slot.module.css";

interface Props {
  icon: IconName;
  onClick: () => void;
  children: ReactNode;
}

/** An empty place under the courses of a term, the size of a course. */
export const Slot = ({ icon, onClick, children }: Props) => (
  <button type="button" className={css.slot} onClick={onClick}>
    <Icon name={icon} />
    {children}
  </button>
);
