import type { Course, SchoolData } from "@uoplan/data";
import { useMemo } from "react";
import { isOffered } from "../../app/courses.ts";
import { useLoaded } from "../../app/data.ts";
import { planner, usePlan, usePlanner } from "../../app/planner.ts";
import { useCourseSearch } from "../../app/useCourseSearch.ts";
import { byStudents, passes, sorted } from "./filters.ts";
import type { Filters } from "./filters.ts";
import { neededTest } from "./needed.ts";

export interface Results {
  /** `undefined` while loading. */
  courses: Course[] | undefined;
  /** There may be others, too many to check at once. */
  hasMore: boolean;
  /** Whether any code or title matches, before the filters. */
  isDirect: boolean;
  failed: boolean;
  retry: () => void;
}

/** The courses for a search and filters, or every course that passes the filters. */
export function useResults(
  data: SchoolData | undefined,
  typed: string,
  subject: string | undefined,
  filters: Filters,
): Results {
  const { direct, mentioned, looking } = useCourseSearch(data, typed);
  const needed = useNeeded(filters.needed === true);
  const isNeeded = needed.test;
  const list = useMemo(() => {
    if (!data) return;
    const found = typed ? [...direct, ...mentioned] : byStudents([...data.courses.values()]);
    const kept = found.filter(
      (course) =>
        (!subject || course.subject === subject) &&
        passes(course, filters) &&
        (!isNeeded || isNeeded(course)),
    );
    return sorted(kept, filters.sort);
  }, [data, typed, direct, mentioned, subject, filters, isNeeded]);
  const fitting = useFitting(list, filters.fits === true);
  const isLoading = (filters.needed && !isNeeded) || (looking && (list?.length ?? 0) === 0);
  return {
    courses: isLoading ? undefined : fitting.courses,
    hasMore: fitting.hasMore,
    isDirect: direct.length > 0,
    failed: needed.failed || fitting.failed,
    retry: needed.failed ? needed.retry : fitting.retry,
  };
}

function useNeeded(isOn: boolean) {
  const degree = usePlanner((s) => s.degree);
  const plans = usePlanner((s) => s.plans);
  const terms = usePlanner((s) => s.terms);
  const courses = Object.values(plans).map((plan) => plan.courses);
  const key = isOn ? JSON.stringify([degree, courses]) : "";
  const { value, failed, retry } = useLoaded(key, async (data) =>
    isOn && degree ? { test: await neededTest(data, { degree, plans, terms }) } : {},
  );
  return { test: value && "test" in value ? value.test : undefined, failed, retry };
}

/** Each subject's sections are a download, so only the first this many are tried. */
const TRIED = 150;

/** Leaves the courses with sections around the classes already chosen. */
function useFitting(list: Course[] | undefined, isOn: boolean) {
  const term = usePlanner((s) => s.term);
  const { courses, timetable, blocked } = usePlan();
  const preferences = usePlanner((s) => s.preferences);
  const possible = isOn
    ? (list ?? []).filter((c) => isOffered(c, term) && !courses.includes(c.code))
    : [];
  const candidates = possible.slice(0, TRIED);
  const codes = candidates.map((c) => c.code);
  const key = isOn ? JSON.stringify([codes, term, timetable, blocked, preferences]) : "";
  const { value, failed, retry } = useLoaded(key, async () => {
    const fits = codes.length > 0 ? await planner.fitting(codes) : [];
    return new Set(fits.map((fit) => fit.course));
  });
  const shown = useMemo(
    () => (isOn && list ? value && list.filter((c) => value.has(c.code)) : list),
    [isOn, list, value],
  );
  const hasMore = possible.length > TRIED;
  return { courses: shown, hasMore, failed: isOn && failed, retry };
}
