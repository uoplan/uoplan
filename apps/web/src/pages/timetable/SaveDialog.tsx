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
import { Button } from "../../ui/Button.tsx";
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
    enrol: "Enrol with these sections",
    enrolSub: "Copy the section codes",
    enrolToolSub: "Copy the section codes, or enrol from your terminal",
    kept: "Your timetable is always kept in this browser.",
    calendarNote: "Open the file that was downloaded to add your classes.",
    copyList: "Copy the list",
    copyCommand: "Copy the command",
    done: "Copied",
    tool: "Or enrol from your terminal with our tool:",
    failed: "Could not copy. Select the text instead.",
  },
  fr: {
    title: "Enregistrer votre horaire",
    calendar: "Ajouter à mon calendrier",
    calendarSub: "Google, Apple ou Outlook",
    copy: "Copier un lien",
    copied: "Lien copié",
    copySub: "Toute personne ayant le lien peut le voir",
    enrol: "S’inscrire à ces sections",
    enrolSub: "Copier les codes de section",
    enrolToolSub: "Copier les codes de section, ou s’inscrire depuis un terminal",
    kept: "Votre horaire est toujours gardé dans ce navigateur.",
    calendarNote: "Ouvrez le fichier téléchargé pour ajouter vos cours.",
    copyList: "Copier la liste",
    copyCommand: "Copier la commande",
    done: "Copié",
    tool: "Ou inscrivez-vous depuis un terminal avec notre outil :",
    failed: "La copie a échoué. Sélectionnez plutôt le texte.",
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

export default function SaveDialog({ onClose }: { onClose: () => void }) {
  const t = useText(text);
  const language = useLanguage();
  const plan = usePlan();
  const term = useTerm();
  const [done, setDone] = useState<"calendar" | "link" | "failed" | null>(null);
  const [enrolling, setEnrolling] = useState(false);
  if (!term) return null;
  const name = termName(language, term);
  const link = `${location.origin}${school.base}/schedule?t=${encodeShare({
    school: school.id,
    term: term.id,
    timetable: plan.timetable,
  })}`;

  const saveCalendar = async () => {
    const { toCalendar } = await import("@uoplan/exchange/ics");
    const courses = chosenCourses(plan);
    const file = toCalendar({ name: `uoplan ${name}`, term, courses, locale: language });
    download(`uoplan ${name}.ics`, file, "text/calendar");
    setDone("calendar");
    track("timetable_exported");
  };
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setDone("link");
      track("timetable_shared");
    } catch {
      setDone("failed");
    }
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
      <ActionRow
        icon="calendar"
        title={t.calendar}
        sub={done === "calendar" ? t.calendarNote : t.calendarSub}
        onClick={() => void saveCalendar()}
      />
      <ActionRow
        icon={done === "link" ? "check" : "link"}
        title={done === "link" ? t.copied : t.copy}
        sub={t.copySub}
        onClick={() => void copyLink()}
      />
      {done === "failed" && <code className={css.code}>{link}</code>}
      <ActionRow
        icon="download"
        title={t.enrol}
        sub={school.has.enrolTool ? t.enrolToolSub : t.enrolSub}
        aria-expanded={enrolling}
        onClick={() => setEnrolling(!enrolling)}
      />
      {enrolling && <Enrol plan={plan} term={term.id} />}
      <p className="mute small">{t.kept}</p>
    </Dialog>
  );
}

function Enrol({ plan, term }: { plan: Plan; term: string }) {
  const t = useText(text);
  const courses = chosenCourses(plan);
  const list = enrolText(courses);
  const command = enrolCommand(term, courses);
  return (
    <div className="stack">
      <pre className={css.code}>{list}</pre>
      <CopyButton label={t.copyList} value={list} />
      {school.has.enrolTool && (
        <>
          <p>{t.tool}</p>
          <pre className={css.code}>
            {"npm install -g @uoplan/cli\n"}
            {command}
          </pre>
          <CopyButton label={t.copyCommand} value={command} />
        </>
      )}
    </div>
  );
}

function CopyButton({ label, value }: { label: string; value: string }) {
  const t = useText(text);
  const [copied, setCopied] = useState<boolean>();
  const copy = () =>
    navigator.clipboard.writeText(value).then(
      () => setCopied(true),
      () => setCopied(false),
    );
  return (
    <Button icon={copied ? "check" : "link"} onClick={() => void copy()}>
      {copied === undefined ? label : copied ? t.done : t.failed}
    </Button>
  );
}
