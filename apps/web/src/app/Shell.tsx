/** What surrounds every page: the bar on top, the tabs of a phone, dialogs, messages. */

import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { IconButton } from "../ui/Button.tsx";
import { Icon } from "../ui/Icon.tsx";
import type { IconName } from "../ui/Icon.tsx";
import { Logo } from "../ui/Logo.tsx";
import { DegreeButton } from "./DegreeButton.tsx";
import { Footer } from "./Footer.tsx";
import { MenuButton } from "./Menu.tsx";
import { closeOverlay, useOverlay } from "./overlay.ts";
import css from "./Shell.module.css";
import { defineText, useText } from "./text.ts";
import { setTheme } from "./theme.ts";
import { Toast } from "./Toast.tsx";

const text = defineText({
  en: {
    main: "Main",
    home: "uoplan, go to your timetable",
    timetable: "Timetable",
    courses: "Courses",
    degree: "Degree",
    theme: "Switch between light and dark",
    skip: "Skip to the page",
  },
  fr: {
    main: "Principal",
    home: "uoplan, aller à votre horaire",
    timetable: "Horaire",
    courses: "Cours",
    degree: "Diplôme",
    theme: "Passer du clair au sombre",
    skip: "Passer au contenu",
  },
});

const SaveDialog = lazy(() => import("../pages/timetable/SaveDialog.tsx"));
const ImportDialog = lazy(() => import("../pages/timetable/ImportDialog.tsx"));
const CourseDialog = lazy(() => import("../pages/timetable/CourseDialog.tsx"));
const DegreeDialog = lazy(() => import("../pages/degree/DegreeDialog.tsx"));

type Tab = "timetable" | "courses" | "degree";

const TABS: { tab: Tab; to: "/" | "/explore" | "/degree"; icon: IconName }[] = [
  { tab: "timetable", to: "/", icon: "calendar" },
  { tab: "courses", to: "/explore", icon: "book" },
  { tab: "degree", to: "/degree", icon: "degree" },
];

function tabOf(pathname: string): Tab | undefined {
  if (pathname === "/" || pathname === "/schedule") return "timetable";
  if (pathname.startsWith("/explore") || pathname.startsWith("/trends")) return "courses";
  return pathname === "/degree" ? "degree" : undefined;
}

export function Shell() {
  const t = useText(text);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const active = tabOf(pathname);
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
      <header className={css.bar}>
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
        {active !== "timetable" && <Footer />}
      </div>
      <nav aria-label={t.main} className={`${css.tabs} phone-only`}>
        {links(css.tab, true)}
      </nav>
      <Overlays />
      <Toast />
    </>
  );
}

function ThemeButton({ label }: { label: string }) {
  const flip = () => {
    const { theme } = document.documentElement.dataset;
    const dark = theme ? theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    setTheme(dark ? "light" : "dark");
  };
  return (
    <IconButton icon="moon" size={20} label={label} onClick={flip} className={css.theme} />
  );
}

function Overlays() {
  const overlay = useOverlay((s) => s.overlay);
  if (!overlay) return null;
  return (
    <Suspense>
      {overlay.show === "degree" && <DegreeDialog onClose={closeOverlay} />}
      {overlay.show === "save" && <SaveDialog onClose={closeOverlay} />}
      {overlay.show === "import" && <ImportDialog onClose={closeOverlay} />}
      {overlay.show === "course" && (
        <CourseDialog key={overlay.code} code={overlay.code} onClose={closeOverlay} />
      )}
    </Suspense>
  );
}
