/** The page before a program is chosen: the question, above what the answer turns into. */

import type { Degree } from "@uoplan/planner";
import { useState } from "react";
import { track } from "../../app/analytics.ts";
import { school } from "../../app/data.ts";
import { planner } from "../../app/planner.ts";
import { schoolYear } from "../../app/termKeys.ts";
import { defineText, useText } from "../../app/text.ts";
import { Preview } from "./Preview.tsx";
import { ProgramPicker } from "./ProgramPicker.tsx";
import css from "./Start.module.css";
import { Transcript, withTranscript } from "./Transcript.tsx";

const text = defineText({
  en: { title: "What are you studying?" },
  fr: { title: "Qu’étudiez-vous ?" },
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

export function Start({ onSet }: { onSet: () => void }) {
  const t = useText(text);
  // Kept here until there is a program, which a transcript does not always name.
  const [draft, setDraft] = useState(newDegree);
  const set = (degree: Degree) => {
    planner.setDegree(degree);
    track("degree_set");
    onSet();
  };
  return (
    <>
      <section className={css.start}>
        <h1>{t.title}</h1>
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
      </section>
      <Preview />
    </>
  );
}
