import { useEffect, useRef } from "react";
import { termName } from "../../app/format.ts";
import { usePlanner } from "../../app/planner.ts";
import { planLater } from "../../app/studied.ts";
import { slotOf } from "../../app/termKeys.ts";
import type { TermKey } from "../../app/termKeys.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Button } from "../../ui/Button.tsx";
import { CourseSearch } from "../../ui/CourseSearch.tsx";
import { Dialog } from "../../ui/Dialog.tsx";
import { CourseTags } from "./CourseTags.tsx";
import css from "./DegreeDialog.module.css";
import { editDegree } from "./useDegree.ts";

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
export function AddDialog({ term, onClose }: { term: TermKey; onClose: () => void }) {
  const t = useText(text);
  const language = useLanguage();
  const codes = usePlanner((s) => s.degree?.later[term]) ?? [];
  const search = useRef<HTMLDivElement>(null);
  // An opened dialog gives the focus to its close button, so take it from there.
  useEffect(() => search.current?.querySelector("input")?.focus(), []);
  const change = (next: string[]) => editDegree((degree) => planLater(degree, term, next));
  return (
    <Dialog title={t.title(termName(language, slotOf(term)))} sub={t.sub} onClose={onClose}>
      <CourseTags codes={codes} onRemove={(at) => change(codes.filter((_, i) => i !== at))} />
      <div ref={search} className={css.search}>
        <CourseSearch anyTerm except={codes} onPick={(c) => change([...codes, c.code])} />
      </div>
      <Button look="primary" onClick={onClose}>
        {t.done}
      </Button>
    </Dialog>
  );
}
