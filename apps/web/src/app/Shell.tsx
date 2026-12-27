/** What surrounds every page: the bar on top, the tabs of a phone, dialogs, messages. */

import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import { IconButton } from "../ui/Button.tsx";
import { Icon } from "../ui/Icon.tsx";
import type { IconName } from "../ui/Icon.tsx";
import { Logo } from "../ui/Logo.tsx";
import { openSearch } from "../pages/courses/SearchSheet.tsx";
import { DegreeButton } from "./DegreeButton.tsx";
import { Footer } from "./Footer.tsx";
import { MenuButton } from "./Menu.tsx";
import { useOverlay } from "./overlay.ts";
import css from "./Shell.module.css";
import { defineText, useText } from "./text.ts";
import { toggleTheme, useIsDark } from "./theme.ts";
import { Toast } from "./Toast.tsx";

const text = defineText({
  en: {
    main: "Main",
    home: "uoPlan, home",
    timetable: "Timetable",
    courses: "Courses",
    degree: "Degree",
    search: "Search",
    theme: "Switch between light and dark",
    skip: "Skip to the page",
  },
  fr: {
    main: "Principal",
    home: "uoPlan, accueil",
    timetable: "Horaire",
    courses: "Cours",
    degree: "Diplôme",
    search: "Chercher",
    theme: "Passer du clair au sombre",
    skip: "Passer au contenu",
  },
});

type Tab = "timetable" | "courses" | "degree";

const TABS: { tab: Tab; to: "/schedule" | "/explore" | "/degree"; icon: IconName }[] = [
  { tab: "timetable", to: "/schedule", icon: "calendar" },
  { tab: "courses", to: "/explore", icon: "book" },
  { tab: "degree", to: "/degree", icon: "degree" },
];

function tabOf(pathname: string): Tab | undefined {
  if (pathname === "/schedule") return "timetable";
  if (pathname.startsWith("/explore") || pathname.startsWith("/trends")) return "courses";
  return pathname === "/degree" ? "degree" : undefined;
}

export function Shell() {
  const t = useText(text);
  const overlay = useOverlay((s) => s.overlay);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const active = tabOf(pathname);
  // The page that is still shown while the next one loads.
  const shown = useRouterState({ select: (s) => (s.resolvedLocation ?? s.location).pathname });
  const links = (className: string, icons: boolean) =>
    TABS.map(({ tab, to, icon }) => (
      <Link
        key={tab}
        to={to}
        className={className}
        aria-current={tab === active ? "page" : undefined}
      >
        {icons && <Icon name={icon} size={20} />}
        {t[tab]}
      </Link>
    ));
  return (
    <>
      <a href="#page" className={css.skip}>
        {t.skip}
      </a>
      <header id="bar" className={css.bar}>
        <Link to="/" aria-label={t.home} className={css.logo}>
          <Logo />
        </Link>
        <nav aria-label={t.main} className={`${css.nav} wide-only`}>
          {links(css.link, false)}
        </nav>
        <div className={css.actions} id="bar-actions">
          <DegreeButton />
          <ThemeButton label={t.theme} />
          <MenuButton />
        </div>
      </header>
      <div id="page" className={css.page} tabIndex={-1}>
        <Outlet />
        {tabOf(shown) !== "timetable" && <Footer />}
      </div>
      <nav id="tabs" aria-label={t.main} className={`${css.tabs} phone-only`}>
        {links(css.tab, true)}
        <button type="button" className={css.tab} onClick={openSearch}>
          <Icon name="search" size={20} />
          {t.search}
        </button>
      </nav>
      {overlay}
      <Toast />
    </>
  );
}

function ThemeButton({ label }: { label: string }) {
  const isDark = useIsDark();
  return (
    <IconButton
      icon={isDark ? "sun" : "moon"}
      size={20}
      label={label}
      data-theme-button
      onClick={(event) => toggleTheme(event.currentTarget)}
      className={css.theme}
    />
  );
}
