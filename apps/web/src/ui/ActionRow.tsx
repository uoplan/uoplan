import type { ComponentProps } from "react";
import css from "./ActionRow.module.css";
import { Icon } from "./Icon.tsx";
import type { IconName } from "./Icon.tsx";

interface Props extends ComponentProps<"button"> {
  icon: IconName;
  title: string;
  sub?: string;
}

/** A wide button with an icon and a line of explanation. */
export const ActionRow = ({ icon, title, sub, ...rest }: Props) => (
  <button type="button" className={css.row} {...rest}>
    <Icon name={icon} size={22} />
    <span className="grow">
      <b>{title}</b>
      {sub && <span>{sub}</span>}
    </span>
  </button>
);
