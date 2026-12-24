import { useState } from "react";
import { usePlanner } from "../../app/planner.ts";
import { planLater } from "../../app/studied.ts";
import type { TermKey } from "../../app/termKeys.ts";
import { defineText, useText } from "../../app/text.ts";
import { Button } from "../../ui/Button.tsx";
import { CourseSearch } from "../../ui/CourseSearch.tsx";
import { editDegree } from "./useDegree.ts";

const text = defineText({
  en: { add: "Add course", search: "Code or name" },
  fr: { add: "Ajouter un cours", search: "Code ou nom" },
});

/** Plans courses for a term without a timetable: a button that turns into a search. */
export function AddCourse({ term, className }: { term: TermKey; className: string }) {
  const t = useText(text);
  const codes = usePlanner((s) => s.degree?.later[term]) ?? [];
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Button icon="plus" className={className} onClick={() => setOpen(true)}>
        {t.add}
      </Button>
    );
  }
  return (
    <div
      onBlur={() => setOpen(false)}
      onKeyDown={(event) => {
        // The first Escape only empties the field.
        if (event.key === "Escape" && !event.defaultPrevented) setOpen(false);
      }}
    >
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
