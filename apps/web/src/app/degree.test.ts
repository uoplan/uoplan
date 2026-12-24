import type { SchoolData } from "@uoplan/data";
import type { RequiresFile } from "@uoplan/data/schema";
import { expect, it, vi } from "vitest";

// The school is read from the address when the module loads.
vi.stubGlobal("location", { pathname: "/carleton" });
vi.stubGlobal("document", { documentElement: {} });
const { missingPrerequisites } = await import("./degree.ts");

const requires: RequiresFile = {
  "BIOC 2300": { type: "course", code: "BIOC 2200", sameTerm: true },
  "CHEM 2204": { type: "course", code: "BIOC 2200" },
};
const fall = "2026 fall";
const winter = "2027 winter";

const data = {
  requires: () => Promise.resolve(requires),
  course: () => null,
  subjects: new Map(),
  index: { school: "carleton", faculties: [], subjects: [] },
} as unknown as SchoolData;

it("lets a prerequisite be taken in the same term where the catalogue does", async () => {
  const missing = async (biochemistry: string) => {
    const plan = [
      { code: "BIOC 2200", term: biochemistry, from: "later" as const },
      { code: "BIOC 2300", term: fall, from: "later" as const },
      { code: "CHEM 2204", term: fall, from: "later" as const },
    ];
    return [...(await missingPrerequisites(data, plan, fall)).keys()];
  };
  expect(await missing(fall)).toEqual(["CHEM 2204"]);
  expect(await missing(winter)).toEqual(["BIOC 2300", "CHEM 2204"]);
});
