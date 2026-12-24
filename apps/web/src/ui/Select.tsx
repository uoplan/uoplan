import { useId } from "react";
import type { ComponentProps } from "react";
import css from "./Select.module.css";

interface Props extends Omit<ComponentProps<"select">, "onChange" | "id"> {
  label: string;
  onChoose: (value: string) => void;
}

/** A list to choose from, with its name above. */
export function Select({ label, onChoose, children, ...rest }: Props) {
  const id = useId();
  return (
    <div className={css.select}>
      <label htmlFor={id}>{label}</label>
      <select id={id} {...rest} onChange={(event) => onChoose(event.target.value)}>
        {children}
      </select>
    </div>
  );
}
