import type { Entry } from "@site/pages/dates/entries";
import { useEffect, useState } from "react";
import { track } from "../../state/analytics";
import { dayEvents, saveToCalendar } from "../../state/calendar";
import { schedule, turnOff, turnOn, useReminders } from "../../state/reminders";
import type { Reminder } from "../../state/reminders";
import { defineText, useText } from "../../state/text";
import { Row } from "../../ui/Row";

const text = defineText({
  en: {
    dates: "Important dates",
    add: "Add all to calendar",
    addSub: (term: string) => `The dates still to come in ${term}`,
    saving: "Adding the dates",
    saved: "Added to your calendar",
    noCalendar: "uoplan may not use your calendar. You can allow it in your phone’s settings.",
    failed: "This did not work. Please try again.",
    remind: "Remind me the day before",
    remindSub: "A notification at 9:00 in the morning",
    on: "On. Press to turn the reminders off",
    blocked: "Your phone blocks notifications from uoplan. Allow them in its settings first.",
  },
  fr: {
    dates: "Dates importantes",
    add: "Tout ajouter au calendrier",
    addSub: (term) => `Les dates à venir, ${term.toLowerCase()}`,
    saving: "Ajout des dates",
    saved: "Ajoutées à votre calendrier",
    noCalendar:
      "uoplan n’a pas accès à votre calendrier. Vous pouvez l’autoriser dans les réglages du téléphone.",
    failed: "Cela n’a pas fonctionné. Veuillez réessayer.",
    remind: "Me le rappeler la veille",
    remindSub: "Une notification à 9 h",
    on: "Activé. Touchez pour arrêter les rappels",
    blocked:
      "Votre téléphone bloque les notifications d’uoplan. Autorisez-les d’abord dans ses réglages.",
  },
});

interface Props {
  /** Of the term. */
  name: string;
  coming: readonly Entry[];
  /** Of every term, for the reminders. */
  all: readonly Entry[];
}

const withDay = (entries: readonly Entry[]) =>
  entries.flatMap(({ from, ...entry }) => (from ? [{ ...entry, from }] : []));

/** Dates in the phone's calendar, and reminders. */
export function KeepDates({ name, coming, all }: Props) {
  const t = useText(text);
  const isOn = useReminders();
  const [calendar, setCalendar] = useState<"saving" | "saved" | "noCalendar" | "failed">();
  const [problem, setProblem] = useState<"blocked" | "failed">();
  const reminders = withDay(all).map((entry): Reminder => ({
    title: entry.title,
    body: entry.detail,
    day: entry.from,
  }));

  useEffect(() => {
    // The dates may have changed since the reminders were set.
    if (isOn) schedule(reminders, t.dates).catch(() => {});
    // oxlint-disable-next-line react/exhaustive-deps -- once each time the page opens
  }, []);

  const save = async () => {
    setCalendar("saving");
    try {
      const isSaved = await saveToCalendar(
        `uoplan ${t.dates}, ${name}`,
        dayEvents(withDay(coming)),
      );
      setCalendar(isSaved ? "saved" : "noCalendar");
    } catch {
      setCalendar("failed");
    }
  };
  const remind = async () => {
    setProblem(undefined);
    try {
      if (isOn) return await turnOff();
      if (await turnOn(reminders, t.dates)) track("notifications_on");
      else setProblem("blocked");
    } catch {
      setProblem("failed");
    }
  };
  return (
    <>
      <Row
        raised
        icon={calendar === "saved" ? "check" : "calendar"}
        title={t.add}
        sub={calendar ? t[calendar] : t.addSub(name)}
        disabled={calendar === "saving" || coming.length === 0}
        onPress={() => void save()}
      />
      <Row
        raised
        icon="bell"
        title={t.remind}
        sub={problem ? t[problem] : isOn ? t.on : t.remindSub}
        action={isOn ? "check" : undefined}
        accessibilityState={{ selected: isOn }}
        onPress={() => void remind()}
      />
    </>
  );
}
