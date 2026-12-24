import { termName } from "@site/app/format";
import { planner, usePlanner } from "../../state/planner";
import { defineText, useLanguage, useText } from "../../state/text";
import { Picker } from "../../ui/Picker";

const text = defineText({ en: { term: "Term" }, fr: { term: "Session" } });

/** The term being planned. */
export function TermPicker({ look }: { look?: "title" }) {
  const t = useText(text);
  const language = useLanguage();
  const terms = usePlanner((s) => s.terms);
  const term = usePlanner((s) => s.term);
  return (
    <Picker
      look={look}
      label={t.term}
      options={terms.map((option) => [option.id, termName(language, option)] as const).reverse()}
      value={term ?? ""}
      onChoose={(id) => void planner.chooseTerm(id)}
    />
  );
}
