/** The real engine. Node can run its WebAssembly, unlike the phone. */

import { readFileSync } from "node:fs";
import path from "node:path";
import { createEngine } from "@uoplan/engine";
import type { Engine } from "@uoplan/engine";

const FILE = path.join(__dirname, "../../../../packages/engine/engine.wasm");

export const newEngine = (): Promise<Engine> =>
  Promise.resolve(createEngine(new WebAssembly.Module(readFileSync(FILE))));
