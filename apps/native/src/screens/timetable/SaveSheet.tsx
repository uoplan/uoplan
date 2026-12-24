import { courseCredits } from "@site/app/credits";
import { number, termName } from "@site/app/format";
import type { CalendarCourse } from "@uoplan/exchange/ics";
import { enrolText } from "@uoplan/exchange/enrol";
import { encodeShare } from "@uoplan/exchange/share";
import { sectionsOf } from "@uoplan/planner";
import type { Plan } from "@uoplan/planner";
import { useState } from "react";
import { Platform, Share } from "react-native";
import { track } from "../../state/analytics";
import { classEvents, saveToCalendar } from "../../state/calendar";
import { school } from "../../state/data";
import { usePlan, useTerm } from "../../state/planner";
import { SITE } from "../../state/links";
import { defineText, plural, useLanguage, useText } from "../../state/text";
import { Row } from "../../ui/Row";
import { Sheet } from "../../ui/Sheet";
import { Words } from "../../ui/Words";

const text = defineText({
  en: {
    title: "Save your timetable",
    calendar: "Add to my calendar",
    calendarSub: "Every class, without the breaks",
    saving: "Adding your classes",
    saved: "Added to your calendar",
    denied: "uoplan may not use your calendar. You can allow it in your phone’s settings.",
    failed: "This did not work. Please try again.",
    link: "Share a link",
    linkSub: "Anyone with the link can see it",
    enrol: "Enrol with these sections",
    enrolSub: "Send yourself the section codes",
    kept: "Your timetable is always kept in this app.",
    course: "course",
    courses: "courses",
    credits: "credits",
    online: "Online",
  },
  fr: {
    title: "Enregistrer votre horaire",
    calendar: "Ajouter à mon calendrier",
    calendarSub: "Tous les cours, sans les congés",
    saving: "Ajout de vos cours",
    saved: "Ajouté à votre calendrier",
    denied:
      "uoplan n’a pas accès à votre calendrier. Vous pouvez l’autoriser dans les réglages du téléphone.",
    failed: "L’ajout a échoué. Veuillez réessayer.",
    link: "Partager un lien",
    linkSub: "Toute personne ayant le lien peut le voir",
    enrol: "S’inscrire à ces sections",
    enrolSub: "S’envoyer les codes de section",
    kept: "Votre horaire est toujours gardé dans cette application.",
    course: "cours",
    courses: "cours",
    credits: "crédits",
    online: "En ligne",
  },
});

const chosenCourses = ({ courses, timetable, snapshots }: Plan): CalendarCourse[] =>
  courses
    .filter((code) => timetable[code])
    .map((code) => ({
      code,
      title: snapshots[code]?.title ?? "",
      people: snapshots[code]?.people ?? {},
      sections: sectionsOf(timetable, snapshots, code),
    }));

export function SaveSheet() {
  const t = useText(text);
  const language = useLanguage();
  const plan = usePlan();
  const term = useTerm();
  const [calendar, setCalendar] = useState<"saving" | "saved" | "denied" | "failed">();
  if (!term) return null;
  const name = `uoplan ${termName(language, term)}`;
  const count = plan.courses.length;
  const credits = plan.courses.reduce((sum, code) => sum + courseCredits(plan, code), 0);

  const addToCalendar = async () => {
    setCalendar("saving");
    try {
      const events = classEvents(term, chosenCourses(plan), t.online);
      const isSaved = await saveToCalendar(name, events);
      setCalendar(isSaved ? "saved" : "denied");
      if (isSaved) track("timetable_exported");
    } catch {
      setCalendar("failed");
    }
  };
  const share = async (message: string) => {
    try {
      const { action } = await Share.share({ message });
      return action === Share.sharedAction;
    } catch {
      return false;
    }
  };
  const shareLink = async () => {
    const code = encodeShare({ school: school.id, term: term.id, timetable: plan.timetable });
    if (await share(`${SITE}${school.base}/schedule?t=${code}`)) track("timetable_shared");
  };
  return (
    <Sheet
      title={t.title}
      sub={`${termName(language, term)}, ${count} ${plural(language, count, t.course, t.courses)}, ${number(language, credits, 2)} ${t.credits}`}
    >
      {Platform.OS !== "web" && (
        <Row
          icon={calendar === "saved" ? "check" : "calendar"}
          title={calendar === "saved" ? t.saved : t.calendar}
          sub={calendar === undefined || calendar === "saved" ? t.calendarSub : t[calendar]}
          disabled={calendar === "saving"}
          onPress={() => void addToCalendar()}
        />
      )}
      <Row icon="link" title={t.link} sub={t.linkSub} onPress={() => void shareLink()} />
      <Row
        icon="download"
        title={t.enrol}
        sub={t.enrolSub}
        onPress={() => void share(enrolText(chosenCourses(plan)))}
      />
      <Words size={14} mute>
        {t.kept}
      </Words>
    </Sheet>
  );
}
