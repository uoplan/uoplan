import { termName } from "../../app/format.ts";
import { planner, usePlanner, useTerm } from "../../app/planner.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Select } from "../../ui/Select.tsx";

const text = defineText({ en: { term: "Term" }, fr: { term: "Session" } });

/** The term's name, which opens the list of terms. */
export function TermSelect({ quiet }: { quiet?: boolean }) {
  const t = useText(text);
  const language = useLanguage();
  const terms = usePlanner((s) => s.terms);
  const term = useTerm();
  if (!term) return null;
  return (
    <Select
      look={quiet ? "inline" : "title"}
      label={t.term}
      value={term.id}
      options={terms.map((option) => [option.id, termName(language, option)])}
      onChoose={(id) => void planner.chooseTerm(id)}
    />
  );
}
