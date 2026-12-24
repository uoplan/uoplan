import { StaleDataError } from "@uoplan/data";
import type { SchoolData } from "@uoplan/data";
import { useCallback, useEffect, useState } from "react";
import { loadData, refresh, school } from "./planner";

export interface Loaded<T> {
  value: T | undefined;
  failed: boolean;
  retry: () => void;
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
        if (current) setState({ key, value });
      } catch (error) {
        // The site has moved on to newer files.
        if (error instanceof StaleDataError) void refresh(true);
        if (current) setState({ key, failed: true });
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

export { loadData, school };
