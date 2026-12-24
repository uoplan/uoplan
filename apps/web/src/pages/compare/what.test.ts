import { expect, it } from "vitest";
import { idsOf, whatOf } from "./what.ts";

it("reads new and old addresses", () => {
  expect(whatOf("courses")).toBe("courses");
  expect(whatOf("faculty")).toBe("faculties");
  expect(whatOf("constructor")).toBeUndefined();
});

it("reads the list, once each and not too many", () => {
  expect(idsOf("CSI 2110, csi-2132,,CSI 2110")).toEqual(["CSI 2110", "csi-2132"]);
  expect(idsOf("a,b,c,d,e")).toEqual(["a", "b", "c", "d"]);
  expect(idsOf()).toEqual([]);
});
