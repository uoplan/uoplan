import { fromTranscript } from "@site/app/transcript";
import type { FromTranscript } from "@site/app/transcript";
import { parseTranscript } from "@uoplan/exchange/transcript";
import type { TextItem } from "@uoplan/exchange/transcript";
import { getDocumentAsync } from "expo-document-picker";
import { File } from "expo-file-system";
import { useState } from "react";
import { View } from "react-native";
import { track } from "../../state/analytics";
import { loadData } from "../../state/data";
import { defineText, useText } from "../../state/text";
import { Row } from "../../ui/Row";
import { Words } from "../../ui/Words";
import TranscriptReader from "./TranscriptReader.dom";

const text = defineText({
  en: {
    transcript: "Upload your transcript",
    transcriptSub: "Fills in your program and the courses you passed",
    private: "The PDF is read on your device and never leaves it.",
    reading: "Reading your transcript",
    found: (n: number) => `Found ${n} passed courses. Check your program below.`,
    unreadable: "No courses found in this file. Choose the PDF of your transcript.",
  },
  fr: {
    transcript: "Téléverser votre relevé de notes",
    transcriptSub: "Remplit votre programme et les cours réussis",
    private: "Le PDF est lu sur votre appareil et n’en sort jamais.",
    reading: "Lecture de votre relevé",
    found: (n) => `${n} cours réussis trouvés. Vérifiez votre programme ci-dessous.`,
    unreadable: "Aucun cours trouvé dans ce fichier. Choisissez le PDF de votre relevé de notes.",
  },
});

export function TranscriptButton({ onRead }: { onRead: (found: FromTranscript) => void }) {
  const t = useText(text);
  const [status, setStatus] = useState(t.private);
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
      setStatus(t.found(found.passed.length));
      onRead(found);
      track("transcript_imported");
    } catch {
      await fail();
    }
  };
  return (
    <View style={{ gap: 6 }}>
      <Row
        icon="upload"
        title={t.transcript}
        sub={t.transcriptSub}
        disabled={file !== undefined}
        onPress={() => void choose()}
      />
      <Words size={14} mute accessibilityLiveRegion="polite">
        {status}
      </Words>
      {file && (
        <View style={{ height: 1, opacity: 0 }}>
          <TranscriptReader file={file} onRead={read} onFail={fail} />
        </View>
      )}
    </View>
  );
}
