import type { ReactNode } from "react";
import { Icon } from "../../ui/Icon.tsx";
import type { IconName } from "../../ui/Icon.tsx";
import css from "./Slot.module.css";

interface Props {
  icon: IconName;
  onClick: () => void;
  children: ReactNode;
}

/** The next free place in a term, as large as a course in it. */
export const Slot = ({ icon, onClick, children }: Props) => (
  <button type="button" className={css.slot} onClick={onClick}>
    <Icon name={icon} />
    {children}
  </button>
);
