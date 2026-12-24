import type { Plan } from "@uoplan/planner";
import { school } from "./data.ts";

/** A course not in the catalogue any more counts as a usual one. */
export const courseCredits = (plan: Plan, code: string): number =>
  plan.snapshots[code]?.credits ?? school.courseCredits;
