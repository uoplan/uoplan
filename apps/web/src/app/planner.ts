/** The student's plan, connected to this browser. */

import { createEngine } from "@uoplan/engine";
import engineUrl from "@uoplan/engine/engine.wasm?url";
import { Arranger, Planner, planOf } from "@uoplan/planner";
import type { Plan, PlannerState } from "@uoplan/planner";
import { useStore } from "zustand";
import { loadData, school } from "./data.ts";
import { storage } from "./storage.ts";

let engine: Promise<WebAssembly.Module> | undefined;

async function compile(): Promise<WebAssembly.Module> {
  try {
    return await WebAssembly.compileStreaming(fetch(engineUrl));
  } catch (error) {
    engine = undefined;
    throw error;
  }
}

/** Fetches the engine early, so that the first course added is placed at once. */
export const loadEngine = (): Promise<WebAssembly.Module> => (engine ??= compile());

export const planner = new Planner({
  school: school.id,
  data: loadData,
  arranger: async () => new Arranger(createEngine(await loadEngine())),
  storage: storage(),
});

export const usePlanner = <T>(select: (state: PlannerState) => T): T =>
  useStore(planner.store, select);

export const usePlan = (): Plan => usePlanner(planOf);

export const useTerm = () => usePlanner((s) => s.terms.find((t) => t.id === s.term));
