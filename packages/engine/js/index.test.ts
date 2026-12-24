import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { createEngine } from "./index.ts";

const wasm = readFileSync(new URL("../engine.wasm", import.meta.url));
const engine = createEngine(new WebAssembly.Module(wasm));

it("answers questions about the loaded courses", () => {
  const section = { id: "A00", type: "LEC", meetings: [[0, 600, 680, 0xffffffff]] };
  engine.call("load", [{ code: "ÉTÉ 1100", sections: [section] }]);
  expect(engine.call("arrange", { courses: ["ÉTÉ 1100"] })).toMatchObject({
    timetables: [{ "ÉTÉ 1100": { LEC: "A00" } }],
    total: 1,
  });
});

it("says what is wrong with a question", () => {
  expect(() => engine.call("arrange", { courses: 5 })).toThrow(/invalid type/);
  expect(engine.call("arrange", { courses: [] })).toMatchObject({ total: 0, problem: null });
});
