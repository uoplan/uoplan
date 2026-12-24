import type { Degree } from "@uoplan/planner";
import { useState } from "react";
import { track } from "../../app/analytics.ts";
import { loadData } from "../../app/data.ts";
import { defineText, useText } from "../../app/text.ts";
import { fromTranscript } from "../../app/transcript.ts";
import type { FromTranscript } from "../../app/transcript.ts";
import { FileButton } from "../../ui/FileButton.tsx";
import css from "./Transcript.module.css";

const text = defineText({
  en: {
    upload: "Upload your transcript",
    drop: "Or drop in your transcript",
    does: "It fills in your program and the courses you passed. The PDF never leaves your device.",
    reading: "Reading your transcript",
    found: (n: number) => `Found ${n} passed courses.`,
    choose: "Now search for your program above.",
    unreadable: "No courses found in this file. Choose the PDF of your transcript.",
  },
  fr: {
    upload: "Téléversez votre relevé de notes",
    drop: "Ou déposez votre relevé de notes",
    does: "Il remplit votre programme et vos cours réussis. Le PDF ne quitte jamais votre appareil.",
    reading: "Lecture de votre relevé",
    found: (n) => `${n} cours réussis trouvés.`,
    choose: "Cherchez maintenant votre programme ci-dessus.",
    unreadable: "Aucun cours trouvé dans ce fichier. Choisissez le PDF de votre relevé de notes.",
  },
});

/** What the student entered, with what the transcript says in its place where both know. */
export function withTranscript(degree: Degree, found: FromTranscript): Degree {
  const isNew = ({ code }: { code: string }) => !found.passed.some((c) => c.code === code);
  return {
    ...degree,
    passed: [...found.passed, ...degree.passed.filter(isNew)],
    later: { ...degree.later, ...found.later },
    year: found.year ?? degree.year,
    programs: found.programs.length > 0 ? found.programs : degree.programs,
  };
}

interface Props {
  onRead: (found: FromTranscript) => void;
  /** A place to drop it on, for next to a search field. */
  drop?: boolean;
}

/** Reads the PDF of a transcript, as a line of text with a link in it. */
export function Transcript({ onRead, drop }: Props) {
  const t = useText(text);
  const [status, setStatus] = useState<string>();
  const read = async (file: File) => {
    setStatus(t.reading);
    try {
      const { readTranscript } = await import("@uoplan/exchange/transcript");
      const transcript = await readTranscript(await file.arrayBuffer());
      const found = await fromTranscript(await loadData(), transcript);
      if (!found) return setStatus(t.unreadable);
      onRead(found);
      track("transcript_imported");
      const count = t.found(found.passed.length);
      setStatus(found.programs.length > 0 ? count : `${count} ${t.choose}`);
    } catch {
      setStatus(t.unreadable);
    }
  };
  return (
    <div className={css.transcript}>
      <FileButton
        look={drop ? undefined : "link"}
        accept=".pdf"
        onChoose={(file) => void read(file)}
      >
        {drop ? t.drop : t.upload}
      </FileButton>
      <p role="status">{status ?? (drop ? "" : t.does)}</p>
    </div>
  );
}
