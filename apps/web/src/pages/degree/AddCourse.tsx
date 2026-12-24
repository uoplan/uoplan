import { useState } from "react";
import { usePlanner } from "../../app/planner.ts";
import { planLater } from "../../app/studied.ts";
import type { TermKey } from "../../app/termKeys.ts";
import { defineText, useText } from "../../app/text.ts";
import { CourseSearch } from "../../ui/CourseSearch.tsx";
import { EmptyTerm, Slot } from "./Slot.tsx";
import slot from "./Slot.module.css";
import { editDegree } from "./useDegree.ts";

const text = defineText({
  en: { add: "Add a course", search: "Code or name" },
  fr: { add: "Ajouter", search: "Code ou nom" },
});

/**
 * Plans courses for a term without a timetable. An empty term is one large button; the
 * search takes the place of its words, or of the last place in the list, at the same size.
 */
export function AddCourse({ term, isEmpty }: { term: TermKey; isEmpty: boolean }) {
  const t = useText(text);
  const codes = usePlanner((s) => s.degree?.later[term]) ?? [];
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Slot icon="plus" large={isEmpty} onClick={() => setOpen(true)}>
        {t.add}
      </Slot>
    );
  }
  return (
    <div
      className={isEmpty ? `${slot.large} ${slot.search}` : slot.search}
      onBlur={() => setOpen(false)}
      onKeyDown={(event) => {
        // The first Escape only empties the field.
        if (event.key === "Escape" && !event.defaultPrevented) setOpen(false);
      }}
    >
      {isEmpty && <EmptyTerm />}
      <CourseSearch
        anyTerm
        autoFocus
        placeholder={t.search}
        except={codes}
        onPick={({ code }) => editDegree((degree) => planLater(degree, term, [...codes, code]))}
      />
    </div>
  );
}
