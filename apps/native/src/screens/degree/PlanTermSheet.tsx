import { termName } from "@site/app/format";
import { planLater } from "@site/app/studied";
import { slotOf } from "@site/app/termKeys";
import type { TermKey } from "@site/app/termKeys";
import { editDegree } from "@site/pages/degree/useDegree";
import { closeSheet } from "../../state/overlay";
import { usePlanner } from "../../state/planner";
import { defineText, useLanguage, useText } from "../../state/text";
import { Button } from "../../ui/Button";
import { CourseSearch } from "../../ui/CourseSearch";
import { Sheet } from "../../ui/Sheet";
import { CourseTags } from "./CourseTags";

const text = defineText({
  en: {
    title: (term: string) => `Courses for ${term}`,
    sub: "There is no timetable for this term yet. Plan what you want to take.",
    done: "Done",
  },
  fr: {
    title: (term) => `Cours de la session ${term.toLowerCase()}`,
    sub: "Cette session n’a pas encore d’horaire. Prévoyez ce que vous voulez suivre.",
    done: "Terminé",
  },
});

/** Plans courses for a term that has no timetable yet. */
export function PlanTermSheet({ term }: { term: TermKey }) {
  const t = useText(text);
  const language = useLanguage();
  const codes = usePlanner((s) => s.degree?.later[term]) ?? [];
  const change = (next: string[]) => editDegree((degree) => planLater(degree, term, next));
  return (
    <Sheet tall title={t.title(termName(language, slotOf(term)))} sub={t.sub}>
      <CourseTags codes={codes} onRemove={(at) => change(codes.filter((_, i) => i !== at))} />
      <CourseSearch
        anyTerm
        autoFocus
        except={codes}
        onPick={(course) => change([...codes, course.code])}
      />
      <Button look="primary" title={t.done} onPress={closeSheet} />
    </Sheet>
  );
}
