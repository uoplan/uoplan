/** The school in the address, its data, and loading things from it. */

import { loadSchool, StaleDataError } from "@uoplan/data";
import type { SchoolData } from "@uoplan/data";
import { schoolOf } from "@uoplan/data/school";
import { arrive } from "./motion.ts";
import { useCallback, useEffect, useState } from "react";

/** Changing school is a new page load, so this never changes. */
export const school = schoolOf(location.pathname);

export const loadData = (): Promise<SchoolData> => loadSchool(school.id);

export interface Loaded<T> {
  value: T | undefined;
  failed: boolean;
  retry: () => void;
}

const RELOADED = "uoplan.reloaded";

/** After a new release the old file names are gone; a fresh page has the new ones. */
export function reloadOnce(): void {
  try {
    if (sessionStorage.getItem(RELOADED)) return;
    sessionStorage.setItem(RELOADED, "1");
    location.reload();
  } catch {
    // Without storage it might reload forever, so leave the page as it is.
  }
}

/**
 * Loads something for a component, again whenever `key` changes.
 * The value of an earlier key is never returned.
 */
export function useLoaded<T>(key: string, load: (data: SchoolData) => T | Promise<T>): Loaded<T> {
  const [state, setState] = useState<{ key: string; value?: T; failed?: boolean }>({ key });
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let current = true;
    const run = async () => {
      try {
        const value = await load(await loadData());
        arrive(() => current && setState({ key, value }));
      } catch (error) {
        if (error instanceof StaleDataError) reloadOnce();
        arrive(() => current && setState({ key, failed: true }));
      }
    };
    void run();
    return () => {
      current = false;
    };
    // `load` is a new function each time; `key` says when its meaning changes.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [key, tries]);
  const retry = useCallback(() => setTries((n) => n + 1), []);
  const now = state.key === key ? state : { value: undefined };
  return { value: now.value, failed: "failed" in now && now.failed === true, retry };
}

/** The course list, once it is there. */
export const useData = (): SchoolData | undefined => useLoaded("data", (data) => data).value;

export const CONTACT = "mailto:admin@uoplan.party?subject=uoPlan";
