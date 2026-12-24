import type { Engine } from "@uoplan/engine";
import { createEngine } from "../../modules/uoplan-engine";

export const newEngine = (): Promise<Engine> => Promise.resolve(createEngine());
