import { useId } from "react";
import type { ReactNode } from "react";
import css from "./Switch.module.css";

interface Props {
  label: string;
  /** What it does, or why it cannot be used. */
  children: ReactNode;
  on: boolean;
  disabled?: boolean;
  onChange: (on: boolean) => void;
}

/** One setting that is on or off, with its explanation. */
export function Switch({ label, children, on, disabled, onChange }: Props) {
  const id = useId();
  return (
    <div className={css.setting}>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-describedby={id}
        disabled={disabled}
        className={css.button}
        onClick={() => onChange(!on)}
      >
        <span>{label}</span>
        <span className={css.track} />
      </button>
      <p id={id} className="mute">
        {children}
      </p>
    </div>
  );
}
