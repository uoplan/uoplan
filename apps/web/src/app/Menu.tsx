import { Link, useRouterState } from "@tanstack/react-router";
import { SCHOOLS } from "@uoplan/data/school";
import type { SchoolId } from "@uoplan/data/school";
import { useEffect, useRef, useState } from "react";
import { IconButton } from "../ui/Button.tsx";
import { Choice } from "../ui/Choice.tsx";
import css from "./Menu.module.css";
import { CONTACT, school } from "./data.ts";
import { useLeaving } from "./motion.ts";
import { defineText, setLanguage, useLanguage, useText } from "./text.ts";
import { setTheme, useTheme } from "./theme.ts";

const text = defineText({
  en: {
    menu: "Menu",
    school: "School",
    language: "Language",
    appearance: "Appearance",
    device: "Auto",
    light: "Light",
    dark: "Dark",
    dates: "Important dates",
    trends: "Grade trends",
    news: "What’s new",
    feedback: "Send feedback",
    support: "Support uoplan",
  },
  fr: {
    menu: "Menu",
    school: "Université",
    language: "Langue",
    appearance: "Apparence",
    device: "Auto",
    light: "Clair",
    dark: "Sombre",
    dates: "Dates importantes",
    trends: "Évolution des notes",
    news: "Nouveautés",
    feedback: "Donner votre avis",
    support: "Soutenir uoplan",
  },
});

/** Goes to the other school, to the same page where it has one. */
function changeSchool(id: SchoolId): void {
  const path = location.pathname.slice(school.base.length);
  const shared = ["/schedule", "/degree", "/explore", "/important-dates-and-deadlines"];
  location.assign(`${SCHOOLS[id].base}${shared.includes(path) ? path : ""}` || "/");
}

export function MenuButton() {
  const t = useText(text);
  const language = useLanguage();
  const theme = useTheme((s) => s.theme);
  // Remembers where it was opened, so that going to another page closes it.
  const [openAt, setOpenAt] = useState<string>();
  const ref = useRef<HTMLDivElement>(null);
  const href = useRouterState({ select: (s) => s.location.href });
  const open = openAt === href;
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      // While the theme changes the page is a picture, and every press lands on its root.
      if (event.target === document.documentElement) return;
      if (!ref.current?.contains(event.target as Node)) setOpenAt(undefined);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpenAt(undefined);
      ref.current?.querySelector("button")?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const panels = useLeaving(open ? [true] : [], String);
  return (
    <div ref={ref} className={css.menu}>
      <IconButton
        icon="menu"
        size={20}
        label={t.menu}
        aria-expanded={open}
        onClick={() => setOpenAt(open ? undefined : href)}
      />
      {panels.map(({ key, leaving }) => (
        <div key={key} className={css.panel} data-leaving={leaving || undefined} inert={leaving}>
          <Choice
            label={t.school}
            options={Object.values(SCHOOLS).map((s) => [s.id, s.shortName] as const)}
            value={school.id}
            onChoose={changeSchool}
          />
          <Choice
            label={t.language}
            options={[
              ["en", "English"],
              ["fr", "Français"],
            ]}
            value={language}
            onChoose={setLanguage}
          />
          <div data-theme-button style={{ display: "contents" }}>
            <Choice
              label={t.appearance}
              options={[
                ["auto", t.device],
                ["light", t.light],
                ["dark", t.dark],
              ]}
              value={theme ?? "auto"}
              onChoose={(chosen, button) => setTheme(chosen === "auto" ? null : chosen, button)}
            />
          </div>
          <div className={css.links}>
            <Link to="/important-dates-and-deadlines">{t.dates}</Link>
            {school.has.grades && <Link to="/trends">{t.trends}</Link>}
            <Link to="/changelog">{t.news}</Link>
            <a href={CONTACT}>{t.feedback}</a>
            <Link to="/donate">{t.support}</Link>
          </div>
        </div>
      ))}
    </div>
  );
}
