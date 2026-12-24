import { Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { Lost } from "../ui/Lost.tsx";
import { useTitle } from "./Page.tsx";
import { defineText, useText } from "./text.ts";

const text = defineText({
  en: {
    title: "Page not found",
    failed: "This part did not load.",
    why: "It will come back with your connection, or you can",
    retry: "try again",
    missing: "Nothing is planned at this address.",
    moved: "It may be mistyped, or the page may be gone. Go to",
    home: "your timetable",
  },
  fr: {
    title: "Page introuvable",
    failed: "Cette partie n’a pas pu se charger.",
    why: "Elle reviendra avec votre connexion, ou vous pouvez",
    retry: "réessayer",
    missing: "Rien n’est prévu à cette adresse.",
    moved: "Elle contient peut-être une erreur, ou la page n’existe plus. Aller à",
    home: "votre horaire",
  },
});

interface Props {
  retry?: () => void;
  isPage?: boolean;
  /** Only the words, where something small is missing. */
  small?: boolean;
}

/** In place of something that could not load. */
export function Failed({ retry = () => location.reload(), isPage, small }: Props) {
  const t = useText(text);
  useEffect(() => {
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [retry]);
  return (
    <Lost title={t.failed} isPage={isPage} small={small}>
      {t.why}{" "}
      <button type="button" onClick={() => retry()}>
        {t.retry}
      </button>
      .
    </Lost>
  );
}

export function NotFound() {
  const t = useText(text);
  useTitle(t.title);
  useEffect(() => {
    // Search engines should not keep addresses that lead nowhere.
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex";
    document.head.append(meta);
    return () => meta.remove();
  }, []);
  return (
    <Lost isPage title={t.missing}>
      {t.moved} <Link to="/">{t.home}</Link>.
    </Lost>
  );
}
