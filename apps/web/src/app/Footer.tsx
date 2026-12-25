import { Link } from "@tanstack/react-router";
import { Logo } from "../ui/Logo.tsx";
import css from "./Footer.module.css";
import { CONTACT, school } from "./data.ts";
import { defineText, useText } from "./text.ts";

const text = defineText({
  en: {
    about: (name: string) => `A free course planner for ${name} students.`,
    by: "Made by Matthew Polak",
    plan: "Plan",
    timetable: "Timetable",
    degree: "Degree",
    dates: "Important dates",
    explore: "Explore",
    courses: "Courses",
    compare: "Compare courses",
    trends: "Grade trends",
    more: "About",
    features: "What it does",
    news: "What’s new",
    support: "Donate",
    code: "Code on GitHub",
    contact: "Contact",
    privacy: "Privacy",
    terms: "Terms",
    unofficial: (name: string) =>
      `Student-run, not affiliated with ${name}. Check important things with your university.`,
  },
  fr: {
    about: (name) => `Un planificateur de cours gratuit pour les étudiants de ${name}.`,
    by: "Créé par Matthew Polak",
    plan: "Planifier",
    timetable: "Horaire",
    degree: "Diplôme",
    dates: "Dates importantes",
    explore: "Explorer",
    courses: "Cours",
    compare: "Comparer des cours",
    trends: "Évolution des notes",
    more: "À propos",
    features: "Ce qu’il fait",
    news: "Nouveautés",
    support: "Faire un don",
    code: "Code sur GitHub",
    contact: "Nous écrire",
    privacy: "Confidentialité",
    terms: "Conditions",
    unofficial: (name) =>
      `Projet étudiant, sans lien officiel avec ${name}. Vérifiez les points importants auprès de votre université.`,
  },
});

export function Footer() {
  const t = useText(text);
  return (
    <footer className={css.footer}>
      <div className={css.inner}>
        <div className={css.about}>
          <p className={css.name}>
            <Logo size={36} />
            uoPlan
          </p>
          <p>{t.about(school.shortName)}</p>
          <p>{t.by}</p>
        </div>
        <nav aria-label={t.plan}>
          <h2>{t.plan}</h2>
          <Link to="/schedule">{t.timetable}</Link>
          <Link to="/degree">{t.degree}</Link>
          <Link to="/important-dates-and-deadlines">{t.dates}</Link>
        </nav>
        <nav aria-label={t.explore}>
          <h2>{t.explore}</h2>
          <Link to="/explore">{t.courses}</Link>
          <Link to="/explore/compare/$what" params={{ what: "courses" }}>
            {t.compare}
          </Link>
          {school.has.grades && <Link to="/trends">{t.trends}</Link>}
        </nav>
        <nav aria-label={t.more}>
          <h2>{t.more}</h2>
          <Link to="/features">{t.features}</Link>
          <Link to="/changelog">{t.news}</Link>
          <Link to="/donate">{t.support}</Link>
          <a href="https://github.com/uoplan/uoplan">{t.code}</a>
          <a href={CONTACT}>{t.contact}</a>
        </nav>
        <div className={css.end}>
          <p>{t.unofficial(school.shortName)}</p>
          <Link to="/privacy">{t.privacy}</Link>
          <Link to="/terms">{t.terms}</Link>
        </div>
      </div>
    </footer>
  );
}
