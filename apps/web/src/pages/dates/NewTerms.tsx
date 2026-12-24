import { useRef, useState } from "react";
import { say } from "../../app/overlay.ts";
import { defineText, useText } from "../../app/text.ts";
import { Switch } from "../../ui/Switch.tsx";
import { notificationStatus, turnOff, turnOn } from "./notifications.ts";

const text = defineText({
  en: {
    label: "Tell me about new terms",
    explain: "Get a notification on this device when the classes of a new term are out.",
    blocked: "Your browser blocks notifications from uoplan. Allow them in its settings first.",
    install: "Add uoplan to your home screen first, then open it from there.",
    unsupported: "This browser cannot show notifications.",
    failed: "That did not work. Try again in a moment.",
  },
  fr: {
    label: "M’avertir des nouveaux trimestres",
    explain:
      "Recevez une notification sur cet appareil quand les cours d’un nouveau trimestre sont publiés.",
    blocked:
      "Votre navigateur bloque les notifications de uoplan. Autorisez-les d’abord dans ses paramètres.",
    install: "Ajoutez d’abord uoplan à votre écran d’accueil, puis ouvrez-le à partir de là.",
    unsupported: "Ce navigateur ne peut pas afficher de notifications.",
    failed: "Cela n’a pas fonctionné. Réessayez dans un instant.",
  },
});

export function NewTerms() {
  const t = useText(text);
  const [status, setStatus] = useState(notificationStatus);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const usable = status === "on" || status === "off";

  const change = async (on: boolean) => {
    if (!box.current) return;
    setBusy(true);
    try {
      await (on ? turnOn(box.current) : turnOff(box.current));
    } catch {
      say(t.failed);
    }
    setStatus(notificationStatus());
    setBusy(false);
  };
  return (
    <section className="card" aria-busy={busy}>
      <Switch
        label={t.label}
        on={status === "on"}
        disabled={!usable || busy}
        onChange={(on) => void change(on)}
      >
        {usable ? t.explain : t[status]}
      </Switch>
      <div ref={box} />
    </section>
  );
}
