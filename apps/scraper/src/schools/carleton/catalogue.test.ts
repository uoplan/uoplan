import { describe, expect, it } from "vitest";
import { archiveName } from "./catalogue.ts";

describe("archiveName", () => {
  it("has two digits for the second year until 2013, and four since", () => {
    expect([2012, 2013, 2014, 2025].map(archiveName)).toEqual([
      "2012-13",
      "2013-14",
      "2014-2015",
      "2025-2026",
    ]);
  });
});
