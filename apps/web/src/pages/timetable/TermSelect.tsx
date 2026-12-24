import { termName } from "../../app/format.ts";
import { planner, usePlanner, useTerm } from "../../app/planner.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Icon } from "../../ui/Icon.tsx";
import css from "./TermSelect.module.css";

const text = defineText({ en: { term: "Term" }, fr: { term: "Session" } });

/** The term's name, which opens the list of terms. */
export function TermSelect({ quiet }: { quiet?: boolean }) {
  const t = useText(text);
  const language = useLanguage();
  const terms = usePlanner((s) => s.terms);
  const term = useTerm();
  if (!term) return null;
  return (
    <span className={quiet ? css.quiet : css.select}>
      <select
        aria-label={t.term}
        value={term.id}
        onChange={(event) => void planner.chooseTerm(event.target.value)}
      >
        {terms.map((option) => (
          <option key={option.id} value={option.id}>
            {termName(language, option)}
          </option>
        ))}
      </select>
      <Icon name="down" size={16} />
    </span>
  );
}
