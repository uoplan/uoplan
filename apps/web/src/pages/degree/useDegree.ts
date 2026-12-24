import type { Term } from "@uoplan/data/schema";
import type { Degree } from "@uoplan/planner";
import { degreeProgress, knowsPast, missingPrerequisites } from "../../app/degree.ts";
import { useLoaded } from "../../app/data.ts";
import { planner, usePlanner } from "../../app/planner.ts";
import { keyOf } from "../../app/termKeys.ts";
import { useKept } from "../../app/useKept.ts";

/** Changes the degree the student has set. */
export function editDegree(change: (degree: Degree) => Degree): void {
  const { degree } = planner.store.getState();
  if (degree) planner.setDegree(change(degree));
}

/** The student's progress, worked out again after every change. */
export function useDegreeProgress(degree: Degree, upNext: Term | undefined) {
  const plans = usePlanner((s) => s.plans);
  const terms = usePlanner((s) => s.terms);
  const key = JSON.stringify([degree, Object.entries(plans).map(([id, p]) => [id, p.courses])]);
  const { value, failed, retry } = useLoaded(`${key}|${terms.length}`, async (data) => {
    const result = await degreeProgress(data, { plans, terms, degree });
    return { ...result, data };
  });
  // The prerequisites are a large file, so the rest does not wait for them.
  const { value: missing } = useLoaded(`${key}|${terms.length}|${!value}`, (data) =>
    value && upNext && knowsPast(degree)
      ? missingPrerequisites(data, value.courses, keyOf(upNext))
      : undefined,
  );
  return { value: useKept(value), missing: useKept(missing), failed, retry };
}
