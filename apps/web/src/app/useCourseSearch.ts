import type { Course, SchoolData } from "@uoplan/data";
import { useEffect, useMemo, useState } from "react";
import { findCourses, findInDescriptions } from "./courses.ts";
import { usePlanner } from "./planner.ts";
import { useLanguage } from "./text.ts";

const NONE: Course[] = [];

/**
 * Courses that match what was typed, best first. `direct` ones match by code or
 * title at once; when there are few, `mentioned` ones have it in their description.
 */
export function useCourseSearch(
  data: SchoolData | undefined,
  typed: string,
): { direct: Course[]; mentioned: Course[]; looking: boolean } {
  const reader = useLanguage();
  const language = usePlanner((s) => s.preferences.language) ?? reader;
  const direct = useMemo(
    () => (data && typed ? findCourses(data, typed, language) : NONE),
    [data, typed, language],
  );
  const [deep, setDeep] = useState<{ query: string; courses: Course[] }>();
  const isDeep = typed.length >= 4 && !/\d/.test(typed) && direct.length <= 3;
  useEffect(() => {
    if (!data || !isDeep) return;
    let current = true;
    const timer = setTimeout(async () => {
      try {
        const courses = await findInDescriptions(data, typed);
        if (current) setDeep({ query: typed, courses });
      } catch {
        // The matches by title are still there.
        if (current) setDeep({ query: typed, courses: NONE });
      }
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [data, typed, isDeep]);
  const isFound = isDeep && deep?.query === typed;
  const mentioned = useMemo(
    () => (isFound && deep ? deep.courses.filter((c) => !direct.includes(c)) : NONE),
    [isFound, deep, direct],
  );
  return { direct, mentioned, looking: isDeep && !isFound };
}
