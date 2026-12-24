/** The page before a program is chosen: one question, and what the answer is good for. */

import type { Degree } from "@uoplan/planner";
import { useState } from "react";
import { track } from "../../app/analytics.ts";
import { school } from "../../app/data.ts";
import { programTitle } from "../../app/programs.ts";
import { schoolYear } from "../../app/termKeys.ts";
import { defineText, useText } from "../../app/text.ts";
import { ProgramPicker, usePrograms } from "./ProgramPicker.tsx";
import { Ring } from "./Ring.tsx";
import css from "./Start.module.css";
import { Transcript, withTranscript } from "./Transcript.tsx";

const text = defineText({
  en: {
    title: "Add your degree",
    why: "See what you still need, and which courses to take next.",
  },
  fr: {
    title: "Ajoutez votre programme",
    why: "Voyez ce qu’il vous reste, et quels cours suivre ensuite.",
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
  return (
    <section className={css.start}>
      <div className={css.ask}>
        <Ring />
        <h1 data-leaves>{t.title}</h1>
        <p data-leaves className="mute">
          {t.why}
        </p>
        <ProgramPicker
          year={draft.year}
          except={[]}
          autoFocus={hasMouse}
          onPick={(slug) => set({ ...draft, programs: [slug] })}
        />
        {school.has.transcripts && (
          <Transcript
            onRead={(found) => {
              const degree = withTranscript(draft, found);
              if (degree.programs.length > 0) set(degree);
              else setDraft(degree);
            }}
          />
        )}
      </div>
    </section>
  );
}
