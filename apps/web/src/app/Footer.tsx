import { Link } from "@tanstack/react-router";
import css from "./Footer.module.css";
import { CONTACT, school } from "./data.ts";
import { defineText, useText } from "./text.ts";

const text = defineText({
  en: {
    privacy: "Privacy",
    terms: "Terms",
    contact: "Contact",
    unofficial: (name: string) => `Student-run, not affiliated with ${name}`,
  },
  fr: {
    privacy: "Confidentialité",
    terms: "Conditions",
    contact: "Nous écrire",
    unofficial: (name) => `Projet étudiant, sans lien officiel avec ${name}`,
  },
});

export function Footer() {
  const t = useText(text);
  return (
    <footer className={css.footer}>
      <Link to="/privacy">{t.privacy}</Link>
      <Link to="/terms">{t.terms}</Link>
      <a href="https://github.com/uoplan/uoplan">GitHub</a>
      <a href={CONTACT}>{t.contact}</a>
      <span>{t.unofficial(school.shortName)}</span>
    </footer>
  );
}
