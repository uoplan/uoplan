import { readUEnroll, readUoZone } from "@uoplan/exchange/imports";
import type { ImportedTimetable } from "@uoplan/exchange/imports";
import { loadSnapshots } from "@uoplan/planner";
import type { Timetable } from "@uoplan/planner";
import { useState } from "react";
import { track } from "../../app/analytics.ts";
import { loadData } from "../../app/data.ts";
import { planner } from "../../app/planner.ts";
import { defineText, useText } from "../../app/text.ts";
import { Button } from "../../ui/Button.tsx";
import { Dialog } from "../../ui/Dialog.tsx";
import { FileButton } from "../../ui/FileButton.tsx";
import css from "./ImportDialog.module.css";
import { ImportSteps } from "./ImportSteps.tsx";

const text = defineText({
  en: {
    title: "Import a timetable",
    file: "Choose",
    or: "Or paste a uEnroll link",
    link: "uEnroll share link",
    open: "Import",
    notes:
      "The page never leaves your device. It replaces that term’s courses, and you can undo that.",
    unreadable: "No timetable found in there. Check that it is the right page or link.",
    otherTerm: "That timetable is for a term we no longer have.",
    offline: "Could not load the courses. Check your connection, then try again.",
  },
  fr: {
    title: "Importer un horaire",
    file: "Choisir",
    or: "Ou collez un lien uEnroll",
    link: "Lien de partage uEnroll",
    open: "Importer",
    notes:
      "La page ne quitte jamais votre appareil. Elle remplace les cours de cette session, ce que vous pourrez annuler.",
    unreadable: "Aucun horaire trouvé. Vérifiez que c’est la bonne page ou le bon lien.",
    otherTerm: "Cet horaire est pour une session que nous n’avons plus.",
    offline: "Impossible de charger les cours. Vérifiez votre connexion, puis réessayez.",
  },
});

export default function ImportDialog({ onClose }: { onClose: () => void }) {
  const t = useText(text);
  const [link, setLink] = useState("");
  const [problem, setProblem] = useState("");

  const open = async (imported: ImportedTimetable | null) => {
    if (!imported) return setProblem(t.unreadable);
    try {
      const data = await loadData();
      const term = imported.term ?? planner.store.getState().term;
      if (!term || !data.term(term)) return setProblem(t.otherTerm);
      const codes = [...new Set(imported.sections.map((s) => s.code))];
      const snapshots = await loadSnapshots(data, term, codes);
      const timetable: Timetable = {};
      for (const { code, section, type } of imported.sections) {
        // Sources without types name the section only, which is enough to find it.
        const found = snapshots[code]?.sections.find(
          (s) => s.id === section && (!type || s.type === type),
        );
        timetable[code] = { ...timetable[code], ...(found && { [found.type]: found.id }) };
      }
      void planner.open(term, timetable);
      track("timetable_imported");
      onClose();
    } catch {
      setProblem(t.offline);
    }
  };
  return (
    <Dialog title={t.title} onClose={onClose}>
      <ImportSteps
        choose={
          <FileButton
            small
            accept=".html,.htm"
            onChoose={async (file) => open(readUoZone(await file.text()))}
          >
            {t.file}
          </FileButton>
        }
      />
      <form className={css.link} action={() => open(readUEnroll(link))}>
        <input
          value={link}
          onChange={(event) => setLink(event.target.value)}
          required
          aria-label={t.link}
          placeholder={t.or}
        />
        <Button type="submit">{t.open}</Button>
      </form>
      {/* In the place of the note, so that the window keeps its size. */}
      <p role={problem ? "alert" : undefined} className={problem ? css.problem : "mute small"}>
        {problem || t.notes}
      </p>
    </Dialog>
  );
}
