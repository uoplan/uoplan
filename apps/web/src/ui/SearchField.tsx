import css from "./Combobox.module.css";
import { Icon } from "./Icon.tsx";

interface Props {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

/** A search field whose results are on the page itself. */
export const SearchField = ({ label, value, onChange }: Props) => (
  <div className={css.search}>
    <Icon name="search" />
    <input
      type="search"
      aria-label={label}
      placeholder={label}
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      enterKeyHint="search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  </div>
);
