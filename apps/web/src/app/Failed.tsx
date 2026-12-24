import { useEffect } from "react";
import { Button, LinkButton } from "../ui/Button.tsx";
import { Notice } from "../ui/Notice.tsx";
import { defineText, useText } from "./text.ts";

const text = defineText({
  en: {
    failed: "This did not load",
    why: "Check your connection, then try again.",
    retry: "Try again",
    missing: "There is no page here",
    moved: "The address may be mistyped, or the page may be gone.",
    home: "Go to your timetable",
  },
  fr: {
    failed: "Le chargement a échoué",
    why: "Vérifiez votre connexion, puis réessayez.",
    retry: "Réessayer",
    missing: "Il n’y a pas de page ici",
    moved: "L’adresse contient peut-être une erreur, ou la page n’existe plus.",
    home: "Aller à votre horaire",
  },
});

/** In place of something that could not load. */
export function Failed({ retry }: { retry?: () => void }) {
  const t = useText(text);
  return (
    <Notice icon="offline" title={t.failed} why={t.why}>
      <Button look="primary" onClick={retry ?? (() => location.reload())}>
        {t.retry}
      </Button>
    </Notice>
  );
}

export function NotFound() {
  const t = useText(text);
  useEffect(() => {
    // Search engines should not keep addresses that lead nowhere.
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex";
    document.head.append(meta);
    return () => meta.remove();
  }, []);
  return (
    <Notice isPage icon="search" title={t.missing} why={t.moved}>
      <LinkButton to="/" look="primary">
        {t.home}
      </LinkButton>
    </Notice>
  );
}
