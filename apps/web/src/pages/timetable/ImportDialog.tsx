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

const text = defineText({
  en: {
    title: "Import a timetable",
    replaces: "It replaces your courses for its term. You can undo it.",
    zone: "From uoZone",
    steps: [
      "Open My Class Schedule, in English, and choose List View.",
      "Save the page with Ctrl+S, or ⌘S on a Mac.",
      "Choose the saved file here.",
    ],
    file: "Choose the saved page",
    enroll: "From uEnroll",
    link: "uEnroll share link",
    open: "Import",
    private: "The page is read on your device and never leaves it.",
    unreadable: "No timetable found in there. Check that it is the right page or link.",
    otherTerm: "That timetable is for a term we no longer have.",
    offline: "Could not load the courses. Check your connection, then try again.",
  },
  fr: {
    title: "Importer un horaire",
    replaces: "Il remplace vos cours pour sa session. Vous pourrez annuler.",
    zone: "D’uoZone",
    steps: [
      "Ouvrez « My Class Schedule », en anglais, et choisissez « List View ».",
      "Enregistrez la page avec Ctrl+S, ou ⌘S sur un Mac.",
      "Choisissez ici le fichier enregistré.",
    ],
    file: "Choisir la page enregistrée",
    enroll: "D’uEnroll",
    link: "Lien de partage uEnroll",
    open: "Importer",
    private: "La page est lue sur votre appareil et n’en sort jamais.",
    unreadable: "Aucun horaire trouvé. Vérifiez que c’est la bonne page ou le bon lien.",
    otherTerm: "Cet horaire est pour une session que nous n’avons plus.",
    offline: "Impossible de charger les cours. Vérifiez votre connexion, puis réessayez.",
  },
});

export default function ImportDialog({ onClose }: { onClose: () => void }) {
  const t = useText(text);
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
    <Dialog title={t.title} sub={t.replaces} onClose={onClose}>
      <section className="stack">
        <h3>{t.zone}</h3>
        <ol className={css.steps}>
          {t.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <FileButton
          accept=".html,.htm"
          onChoose={async (file) => open(readUoZone(await file.text()))}
        >
          {t.file}
        </FileButton>
        <p className="mute small">{t.private}</p>
      </section>
      <form
        className="stack"
        action={(form) => open(readUEnroll(String(form.get("link") ?? "")))}
      >
        <h3>{t.enroll}</h3>
        <div className={css.link}>
          <input name="link" required aria-label={t.link} placeholder="https://uenroll.ca/…" />
          <Button type="submit">{t.open}</Button>
        </div>
      </form>
      {problem && (
        <p role="alert" className={css.problem}>
          {problem}
        </p>
      )}
    </Dialog>
  );
}
