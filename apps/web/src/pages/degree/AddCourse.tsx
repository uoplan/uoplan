import { resize } from "../../app/motion.ts";
import { useRef, useState } from "react";
import { usePlanner } from "../../app/planner.ts";
import { planLater } from "../../app/studied.ts";
import type { TermKey } from "../../app/termKeys.ts";
import { defineText, useText } from "../../app/text.ts";
import { CourseSearch } from "../../ui/CourseSearch.tsx";
import { Slot } from "./Slot.tsx";
import slot from "./Slot.module.css";
import { editDegree } from "./useDegree.ts";

const text = defineText({
  en: { add: "Add a course", search: "Code or name" },
  fr: { add: "Ajouter", search: "Code ou nom" },
});

/** Plans courses for a term without a timetable. The search takes the place of its button, at the same size. */
export function AddCourse({ term }: { term: TermKey }) {
  const t = useText(text);
  const codes = usePlanner((s) => s.degree?.later[term]) ?? [];
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  if (!open) {
    return (
      <Slot icon="plus" onClick={() => setOpen(true)}>
        {t.add}
      </Slot>
    );
  }
  return (
    <div
      ref={box}
      className={slot.search}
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
        onPick={({ code }) => {
          const list = box.current?.closest("section")?.querySelector("ul");
          const add = () => editDegree((degree) => planLater(degree, term, [...codes, code]));
          resize(list ?? null, add);
        }}
      />
    </div>
  );
}
