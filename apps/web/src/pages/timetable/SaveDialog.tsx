import { enrolCommand, enrolText } from "@uoplan/exchange/enrol";
import { encodeShare } from "@uoplan/exchange/share";
import { sectionsOf } from "@uoplan/planner";
import type { Plan } from "@uoplan/planner";
import { useState } from "react";
import { track } from "../../app/analytics.ts";
import { school } from "../../app/data.ts";
import { download } from "../../app/download.ts";
import { termName } from "../../app/format.ts";
import { usePlan, useTerm } from "../../app/planner.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { ActionRow } from "../../ui/ActionRow.tsx";
import { Dialog } from "../../ui/Dialog.tsx";
import css from "./SaveDialog.module.css";
import { CourseCount } from "./Sidebar.tsx";

const text = defineText({
  en: {
    title: "Save your timetable",
    calendar: "Add to my calendar",
    calendarSub: "Google, Apple or Outlook",
    copy: "Copy a link",
    copied: "Link copied",
    copySub: "Anyone with the link can see it",
    enrol: "Copy my sections",
    enrolled: "Sections copied",
    enrolSub: "A list to follow when you enrol",
    calendarNote: "Now open the downloaded file",
    tool: "Enrolling with our terminal tool?",
    command: "Copy its command",
    commandDone: "Command copied",
    failed: "Could not copy. Select the text instead:",
  },
  fr: {
    title: "Enregistrer votre horaire",
    calendar: "Ajouter à mon calendrier",
    calendarSub: "Google, Apple ou Outlook",
    copy: "Copier un lien",
    copied: "Lien copié",
    copySub: "Toute personne ayant le lien peut le voir",
    enrol: "Copier mes sections",
    enrolled: "Sections copiées",
    enrolSub: "Une liste à suivre lors de l’inscription",
    calendarNote: "Ouvrez maintenant le fichier téléchargé",
    tool: "Inscription avec notre outil de terminal ?",
    command: "Copier sa commande",
    commandDone: "Commande copiée",
    failed: "La copie a échoué. Sélectionnez plutôt le texte :",
  },
});

const chosenCourses = ({ courses, timetable, snapshots }: Plan) =>
  courses
    .filter((code) => timetable[code])
    .map((code) => ({
      code,
      title: snapshots[code]?.title ?? "",
      people: snapshots[code]?.people ?? {},
      sections: sectionsOf(timetable, snapshots, code),
    }));

type Copied = "link" | "sections" | "command";

export default function SaveDialog({ onClose }: { onClose: () => void }) {
  const t = useText(text);
  const language = useLanguage();
  const plan = usePlan();
  const term = useTerm();
  const [done, setDone] = useState<"calendar" | Copied | null>(null);
  /** What the browser did not let us copy. */
  const [refused, setRefused] = useState("");
  if (!term) return null;
  const name = termName(language, term);

  const saveCalendar = async () => {
    const { toCalendar } = await import("@uoplan/exchange/ics");
    const courses = chosenCourses(plan);
    const file = toCalendar({ name: `uoPlan ${name}`, term, courses, locale: language });
    download(`uoPlan ${name}.ics`, file, "text/calendar");
    setDone("calendar");
    track("timetable_exported");
  };
  const copy = async (what: Copied, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setDone(what);
      setRefused("");
      if (what === "link") track("timetable_shared");
    } catch {
      setRefused(value);
    }
  };
  const link = () => {
    const { timetable } = plan;
    const code = encodeShare({ school: school.id, term: term.id, timetable });
    // Only for the picture in link previews: the page itself is in the reader’s language.
    const inFrench = language === "fr" ? "&l=fr" : "";
    return `${location.origin}${school.base}/schedule?t=${code}${inFrench}`;
  };
  return (
    <Dialog
      title={t.title}
      sub={
        <>
          {name}, <CourseCount />
        </>
      }
      onClose={onClose}
    >
      <div className={css.rows}>
        <ActionRow
          icon={done === "calendar" ? "check" : "calendar"}
          title={t.calendar}
          sub={done === "calendar" ? t.calendarNote : t.calendarSub}
          onClick={() => void saveCalendar()}
        />
        <ActionRow
          icon={done === "link" ? "check" : "link"}
          title={done === "link" ? t.copied : t.copy}
          sub={t.copySub}
          onClick={() => void copy("link", link())}
        />
        <ActionRow
          icon={done === "sections" ? "check" : "copy"}
          title={done === "sections" ? t.enrolled : t.enrol}
          sub={t.enrolSub}
          onClick={() => void copy("sections", enrolText(chosenCourses(plan)))}
        />
      </div>
      {refused && (
        <div role="alert">
          <p className="small">{t.failed}</p>
          <pre className={css.code}>{refused}</pre>
        </div>
      )}
      {school.has.enrolTool && (
        <p className="mute small">
          {t.tool}{" "}
          <button
            type="button"
            className={css.command}
            onClick={() => void copy("command", enrolCommand(term.id, chosenCourses(plan)))}
          >
            {done === "command" ? t.commandDone : t.command}
          </button>
        </p>
      )}
    </Dialog>
  );
}
