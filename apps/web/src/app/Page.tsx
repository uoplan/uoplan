import { useEffect } from "react";
import type { ReactNode } from "react";
import css from "./Page.module.css";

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

export function useTitle(title: string): void {
  useEffect(() => {
    document.title = title ? `${title} | uoplan` : "uoplan";
  }, [title]);
}
