import { useEffect } from "react";
import type { ReactNode } from "react";
import { school } from "./data.ts";
import css from "./Page.module.css";
import { defineText, useText } from "./text.ts";

const text = defineText({
  en: { home: `uoPlan: ${school.shortName} course planner` },
  fr: { home: `uoPlan : planificateur de cours, ${school.shortName}` },
});

interface Props {
  /** For the browser tab. */
  title: string;
  /** Narrow, for pages that are read rather than used. */
  narrow?: boolean;
  children: ReactNode;
}

/** The frame of every page but the timetable. */
export function Page({ title, narrow, children }: Props) {
  useTitle(title);
  return <main className={`${css.page} ${narrow ? css.narrow : ""}`}>{children}</main>;
}

/** Without a title, the tab says what the site is. */
export function useTitle(title: string): void {
  const { home } = useText(text);
  useEffect(() => {
    document.title = title ? `${title} | uoPlan` : home;
  }, [title, home]);
}
