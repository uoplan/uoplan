import { fromTranscript } from "@site/app/transcript";
import type { FromTranscript } from "@site/app/transcript";
import { parseTranscript } from "@uoplan/exchange/transcript";
import type { TextItem } from "@uoplan/exchange/transcript";
import type { Degree } from "@uoplan/planner";
import { getDocumentAsync } from "expo-document-picker";
import { File } from "expo-file-system";
import { useState } from "react";
import { View } from "react-native";
import { track } from "../../state/analytics";
import { loadData } from "../../state/data";
import { defineText, useText } from "../../state/text";
import { useColors } from "../../state/theme";
import { Button } from "../../ui/Button";
import { Words } from "../../ui/Words";
import TranscriptReader from "./TranscriptReader.dom";

const text = defineText({
  en: {
    transcript: "Or use your transcript",
    reading: "Reading your transcript",
    found: (n: number) => `Found ${n} passed courses.`,
    choose: "Now search for your program above.",
    unreadable: "No courses found in this file. Choose the PDF of your transcript.",
  },
  fr: {
    transcript: "Ou utiliser votre relevé de notes",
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

/** Reads the PDF of a transcript, for next to a field that asks the same. */
export function TranscriptButton({ onRead }: { onRead: (found: FromTranscript) => void }) {
  const t = useText(text);
  const { accent, field } = useColors();
  const [status, setStatus] = useState<string>();
  const [file, setFile] = useState<string>();

  const fail = async () => {
    setFile(undefined);
    setStatus(t.unreadable);
  };
  const choose = async () => {
    const { assets } = await getDocumentAsync({ type: "application/pdf" });
    if (!assets?.[0]) return;
    setStatus(t.reading);
    try {
      const copy = new File(assets[0].uri);
      setFile(await copy.base64());
      // A transcript is private, so the copy made for the app does not stay around.
      copy.delete();
    } catch {
      await fail();
    }
  };
  const read = async (pages: TextItem[][]) => {
    try {
      const found = await fromTranscript(await loadData(), parseTranscript(pages));
      if (!found) return await fail();
      setFile(undefined);
      const count = t.found(found.passed.length);
      setStatus(found.programs.length > 0 ? count : `${count} ${t.choose}`);
      onRead(found);
      track("transcript_imported");
    } catch {
      await fail();
    }
  };
  return (
    <View style={{ gap: 6, width: "100%" }}>
      <Button
        icon="upload"
        title={t.transcript}
        color={accent}
        style={{ minHeight: 50, borderColor: field, borderStyle: "dashed" }}
        disabled={file !== undefined}
        onPress={() => void choose()}
      />
      {status && (
        <Words size={15} mute accessibilityLiveRegion="polite">
          {status}
        </Words>
      )}
      {file && (
        <View style={{ height: 1, opacity: 0 }}>
          <TranscriptReader file={file} onRead={read} onFail={fail} />
        </View>
      )}
    </View>
  );
}
