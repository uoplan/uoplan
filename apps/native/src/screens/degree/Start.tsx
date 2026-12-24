/** The page before a program is chosen: one question. */

import { schoolYear } from "@site/app/termKeys";
import type { Degree } from "@uoplan/planner";
import { useState } from "react";
import { StyleSheet } from "react-native";
import { track } from "../../state/analytics";
import { school } from "../../state/data";
import { planner } from "../../state/planner";
import { defineText, useText } from "../../state/text";
import { Card } from "../../ui/Card";
import { Heading } from "../../ui/Words";
import { ProgramPicker } from "./ProgramPicker";
import { Ring } from "./Ring";
import { TranscriptButton, withTranscript } from "./TranscriptButton";

const text = defineText({
  en: { title: "Add your degree" },
  fr: { title: "Ajoutez votre programme" },
});

const newDegree = (): Degree => ({
  programs: [],
  year: schoolYear(new Date()),
  passed: [],
  later: {},
  assigned: {},
  immersion: false,
});

export function Start({ onSet }: { onSet: () => void }) {
  const t = useText(text);
  // Kept here until there is a program, which a transcript does not always name.
  const [draft, setDraft] = useState(newDegree);
  const set = (degree: Degree) => {
    onSet();
    planner.setDegree(degree);
    track("degree_set");
  };
  return (
    <Card style={styles.start}>
      <Ring />
      <Heading level={1} center style={styles.title}>
        {t.title}
      </Heading>
      <ProgramPicker
        year={draft.year}
        except={[]}
        onPick={(slug) => set({ ...draft, programs: [slug] })}
      />
      {school.has.transcripts && (
        <TranscriptButton
          onRead={(found) => {
            const degree = withTranscript(draft, found);
            if (degree.programs.length > 0) set(degree);
            else setDraft(degree);
          }}
        />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  start: { alignItems: "center", paddingVertical: 36 },
  title: { marginTop: 6, marginBottom: 6 },
});
