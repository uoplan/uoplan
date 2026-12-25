import { useRef, useState } from "react";
import { say } from "../../app/overlay.ts";
import { defineText, useText } from "../../app/text.ts";
import { Button } from "../../ui/Button.tsx";
import css from "./NewTerms.module.css";
import { notificationStatus, turnOff, turnOn } from "./notifications.ts";

const text = defineText({
  en: {
    label: "Tell me about new terms",
    on: "This device gets a notification when the classes of a new term are out.",
    off: "No more notifications about new terms.",
    blocked: "Your browser blocks notifications from uoPlan. Allow them in its settings first.",
    install: "Add uoPlan to your home screen first, then open it from there.",
    failed: "That did not work. Try again in a moment.",
  },
  fr: {
    label: "M’avertir des nouvelles sessions",
    on: "Cet appareil recevra une notification quand les cours d’une nouvelle session seront publiés.",
    off: "Plus de notifications sur les nouvelles sessions.",
    blocked:
      "Votre navigateur bloque les notifications de uoPlan. Autorisez-les d’abord dans ses paramètres.",
    install: "Ajoutez d’abord uoPlan à votre écran d’accueil, puis ouvrez-le à partir de là.",
    failed: "Cela n’a pas fonctionné. Réessayez dans un instant.",
  },
});

/** The term that is not there yet: a bell in the row of terms. */
export function NewTerms() {
  const t = useText(text);
  const [status, setStatus] = useState(notificationStatus);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  if (status === "unsupported") return null;

  const change = async () => {
    if (!box.current) return;
    if (status === "blocked" || status === "install") return say(t[status]);
    const on = status === "off";
    setBusy(true);
    try {
      await (on ? turnOn(box.current) : turnOff(box.current));
      const now = notificationStatus();
      if (now !== "install" && now !== "unsupported") say(t[now]);
    } catch {
      say(t.failed);
    }
    setStatus(notificationStatus());
    setBusy(false);
  };
  return (
    <>
      <Button
        icon="bell"
        className={css.bell}
        aria-pressed={status === "on"}
        aria-busy={busy}
        disabled={busy}
        onClick={() => void change()}
      >
        {t.label}
      </Button>
      <div ref={box} />
    </>
  );
}
