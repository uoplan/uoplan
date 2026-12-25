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
    drop: "Or upload your transcript",
    upload: "Upload transcript",
    reading: "Reading your transcript",
    found: (n: number) => `Found ${n} passed courses.`,
    choose: "Now search for your program above.",
    unreadable: "No courses found in this file. Choose the PDF of your transcript.",
  },
  fr: {
    drop: "Ou téléversez votre relevé de notes",
    upload: "Téléverser un relevé",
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
  /** There is no program yet, which the transcript may not name. */
  needsProgram?: boolean;
  /** By itself in a row of buttons, not under a field. */
  small?: boolean;
}

/** Reads the PDF of a transcript, for next to a field that asks the same. */
export function Transcript({ onRead, needsProgram, small }: Props) {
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
      setStatus(!needsProgram || found.programs.length > 0 ? count : `${count} ${t.choose}`);
    } catch {
      setStatus(t.unreadable);
    }
  };
  return (
    <div className={small ? css.small : css.transcript}>
      <FileButton small={small} accept=".pdf" onChoose={(file) => void read(file)}>
        {small ? t.upload : t.drop}
      </FileButton>
      <p role="status">{status}</p>
    </div>
  );
}
