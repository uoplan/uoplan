/** The page before a program is chosen: search for it, or look for it by faculty. */

import type { Degree } from "@uoplan/planner";
import { useState } from "react";
import { track } from "../../app/analytics.ts";
import { school } from "../../app/data.ts";
import { programTitle } from "../../app/programs.ts";
import { schoolYear } from "../../app/termKeys.ts";
import { defineText, useText } from "../../app/text.ts";
import { Faculties } from "./Faculties.tsx";
import { ProgramPicker, usePrograms } from "./ProgramPicker.tsx";
import css from "./Start.module.css";
import { Transcript, withTranscript } from "./Transcript.tsx";

const text = defineText({
  en: {
    title: "Add your degree",
  },
  fr: {
    title: "Ajoutez votre programme",
  },
});

const newDegree = (): Degree => ({
  programs: [],
  year: schoolYear(new Date()),
  passed: [],
  later: {},
  assigned: {},
  immersion: false,
});

/** On a phone the keyboard would cover half of the page. */
const hasMouse = matchMedia("(hover: hover)").matches;

interface Props {
  /** `title` is the name of the program. */
  onSet: (degree: Degree, title: string) => void;
}

export function Start({ onSet }: Props) {
  const t = useText(text);
  // Kept here until there is a program, which a transcript does not always name.
  const [draft, setDraft] = useState(newDegree);
  const programs = usePrograms(draft.year).value;
  const set = (degree: Degree) => {
    track("degree_set");
    const program = programs?.find(({ slug }) => slug === degree.programs[0]);
    onSet(degree, program ? programTitle(program.title) : "");
  };
  const pick = (slug: string) => set({ ...draft, programs: [slug] });
  return (
    <>
      <section className={css.search}>
        <h1 data-leaves>{t.title}</h1>
        <div className={css.fields}>
          <div>
            <ProgramPicker year={draft.year} except={[]} autoFocus={hasMouse} onPick={pick} />
          </div>
          {school.has.transcripts && (
            <Transcript
              needsProgram
              small
              onRead={(found) => {
                const degree = withTranscript(draft, found);
                if (degree.programs.length > 0) set(degree);
                else setDraft(degree);
              }}
            />
          )}
        </div>
      </section>
      <Faculties year={draft.year} onPick={pick} />
    </>
  );
}
