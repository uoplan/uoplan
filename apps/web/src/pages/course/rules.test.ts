import type { Requires } from "@uoplan/data/schema";
import { expect, it } from "vitest";
import { saysAll } from "./rules.ts";

const course = (code: string): Requires => ({ type: "course", code });
const either: Requires = { type: "any", of: [course("COMP 1006"), course("COMP 1406")] };

it("repeats the catalogue only when it says more", () => {
  expect(saysAll(either, "COMP 1006 or COMP 1406.")).toBe(true);
  expect(saysAll(either, "(COMP 1006 or COMP 1406) with a minimum grade of C-.")).toBe(false);
  const physics: Requires = {
    type: "any",
    of: ["OAC", "4U Physics"].map((text) => ({ type: "other", text })),
  };
  expect(saysAll(physics, "OAC or 4U Physics")).toBe(true);
  expect(saysAll({ type: "all", of: [either, course("MAT 1348")] }, "MAT 1348")).toBe(false);
});
