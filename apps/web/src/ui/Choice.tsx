import css from "./Choice.module.css";

interface Props<T> {
  /** Shown above, or only read out with `quiet`. */
  label: string;
  hideLabel?: boolean;
  options: readonly (readonly [value: T, label: string])[];
  value: T | readonly T[];
  onChoose: (value: T, button: HTMLElement) => void;
  columns?: number;
}

/** A row of buttons where one, or with a list as `value` several, can be chosen. */
export function Choice<T extends string | number | boolean | undefined>({
  label,
  hideLabel,
  options,
  value,
  onChoose,
  columns = options.length,
}: Props<T>) {
  const chosen = (option: T) => (Array.isArray(value) ? value.includes(option) : value === option);
  return (
    <fieldset className={css.choice}>
      <legend className={hideLabel ? "hidden" : css.label}>{label}</legend>
      <div style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {options.map(([option, name]) => (
          <button
            key={String(option)}
            type="button"
            aria-pressed={chosen(option)}
            onClick={(event) => onChoose(option, event.currentTarget)}
          >
            {name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
