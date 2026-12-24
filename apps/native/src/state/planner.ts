/**
 * The chosen school, its data, and the student's plan.
 *
 * Another school or newer data starts a new session, like reloading a web page:
 * `school` and `planner` are replaced and every screen is made again.
 */

import "./polyfills";
import type { SchoolData } from "@uoplan/data";
import { SCHOOLS } from "@uoplan/data/school";
import type { School, SchoolId } from "@uoplan/data/school";
import { Arranger, Planner, planOf } from "@uoplan/planner";
import type { Plan, PlannerState } from "@uoplan/planner";
import { create, useStore } from "zustand";
import { downloadSchool, hasNewer } from "./download";
import { newEngine } from "./engine";
import { storage } from "./files";

const KEY = "uoplan.school";

function savedSchool(): School {
  const id = storage.getItem(KEY) ?? "";
  return Object.hasOwn(SCHOOLS, id) ? SCHOOLS[id as SchoolId] : SCHOOLS.uottawa;
}

export let school = savedSchool();
export let planner = newPlanner();
let data: Promise<SchoolData> | undefined;

export function loadData(): Promise<SchoolData> {
  if (!data) {
    const loading = downloadSchool(school.id);
    data = loading;
    // A failed download may be tried again.
    loading.catch(() => {
      if (data === loading) data = undefined;
    });
  }
  return data;
}

function newPlanner(): Planner {
  return new Planner({
    school: school.id,
    data: () => loadData(),
    arranger: async () => new Arranger(await newEngine()),
    storage,
  });
}

/** Counts the sessions. The screens hang from it. */
export const useSession = create(() => 0);

export function restart(id: SchoolId = school.id): void {
  storage.setItem(KEY, id);
  school = SCHOOLS[id];
  data = undefined;
  planner = newPlanner();
  void planner.start();
  useSession.setState((n) => n + 1, true);
}

let checked = Date.now();
const HOUR = 3_600_000;

/** After a while in the background, or when a file is gone, there may be newer data. */
export async function refresh(now = false): Promise<void> {
  if (!now && Date.now() - checked < HOUR) return;
  checked = Date.now();
  if (await hasNewer(school.id)) restart();
}

export const usePlanner = <T>(select: (state: PlannerState) => T): T =>
  useStore(planner.store, select);

export const usePlan = (): Plan => usePlanner(planOf);

export const useTerm = () => usePlanner((s) => s.terms.find((t) => t.id === s.term));
