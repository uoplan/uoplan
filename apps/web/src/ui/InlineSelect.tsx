import type { ComponentProps } from "react";
import { Icon } from "./Icon.tsx";
import css from "./InlineSelect.module.css";

interface Props extends Omit<ComponentProps<"select">, "onChange"> {
  /** Only read out. */
  label: string;
  onChoose: (value: string) => void;
}

/** A choice that reads as part of the text around it. */
export const InlineSelect = ({ label, onChoose, children, ...rest }: Props) => (
  <span className={css.select}>
    <select {...rest} aria-label={label} onChange={(event) => onChoose(event.target.value)}>
      {children}
    </select>
    <Icon name="down" size={16} />
  </span>
);
