import fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { normalizeCode, SchoolData } from "./index.ts";
import type { IndexFile, Term } from "./schema.ts";
import { CourseSearch, DescriptionSearch, isTypo } from "./search.ts";
import { termOf } from "./term.ts";
import { foldWords, readWords, slugify, writeWords } from "./words.ts";

const index = {
  school: "uottawa",
  terms: [
    { id: "2269", folder: "sections/2269.a" },
    { id: "2271", folder: "sections/2271.b" },
  ],
  programYears: [
    { year: 2026, file: "p26" },
    { year: 2024, file: "p24" },
  ],
  subjects: [
    {
      code: "CSI",
      name: "Computer Science",
      nameFr: "Informatique",
      faculty: null,
      courses: [
        ["2110", "Data Structures and Algorithms", 3, 0b10, 650, 4000],
        ["2101", "Discrete Structures", 3, 0b11, 600, 3000, 380, ["CSI 2501"]],
        ["5100", "Data Integration", 3],
      ],
    },
    {
      code: "MAT",
      name: "Mathematics",
      nameFr: "Mathématiques",
      faculty: null,
      courses: [["1320", "Calculus I", 3, 0b11]],
    },
  ],
  files: { retired: "retired.x.json", subjects: "subjects.y" },
} as unknown as IndexFile;

describe("SchoolData", () => {
  it("reads terms, aliases and missing values", () => {
    const data = new SchoolData(index, vi.fn());
    expect(data.course("CSI 2110")?.terms).toEqual(["2271"]);
    expect(data.course("CSI 2501")?.code).toBe("CSI 2101");
    expect(data.course("CSI 5100")).toMatchObject({ average: 0, terms: [], aliases: [] });
  });

  it("asks for a file once, and again after a failure", async () => {
    const file = { people: {}, courses: { "2110": { description: "Trees." } } };
    const fetcher = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(file);
    const data = new SchoolData(index, fetcher);
    await expect(data.detail("CSI 2110")).rejects.toThrow("offline");
    const both = await Promise.all([data.detail("CSI 2110"), data.detail("CSI 2101")]);
    expect(both[0].detail.description).toBe("Trees.");
    expect(fetcher.mock.calls).toEqual([
      ["uottawa/subjects.y/CSI-2.json"],
      ["uottawa/subjects.y/CSI-2.json"],
    ]);
  });

  it("does not ask for sections of a subject without classes", async () => {
    const fetcher = vi.fn();
    const data = new SchoolData(index, fetcher);
    expect(await data.sections("2269", "PHY")).toEqual({ people: {}, courses: [] });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("uses the catalogue of the starting year", async () => {
    const fetcher = vi.fn().mockResolvedValue([]);
    const data = new SchoolData(index, fetcher);
    await data.programs(2025);
    await data.programs(2019);
    await data.programs(2026);
    expect(fetcher.mock.calls.map((c) => c[0])).toEqual(["uottawa/p24", "uottawa/p26"]);
  });
});

describe("CourseSearch", () => {
  const search = new CourseSearch(new SchoolData(index, vi.fn()));
  const codes = (query: string) => search.find(query).map((c) => c.code);

  it.each([
    ["csi2110", "CSI 2110"],
    ["CSI 21", "CSI 2110"],
    ["1320", "MAT 1320"],
    ["data struct", "CSI 2110"],
    ["algoritms", "CSI 2110"],
    ["mathématiques", "MAT 1320"],
    ["informatique", "CSI 2110"],
  ])("%s finds %s first", (query, code) => expect(codes(query)[0]).toBe(code));

  it("puts the introduction to a subject before its narrower courses", () => {
    const course = (number: string, title: string) => [number, title, 3, 0b1, 650, 100];
    const courses = [
      course("3121", "Psychology of Women and Gender"),
      course("1101", "Introduction to Psychology: Foundations"),
    ];
    const subjects = [{ code: "PSY", name: "Psychology", nameFr: "Psychologie", courses }];
    const data = new SchoolData({ ...index, subjects } as unknown as typeof index, vi.fn());
    expect(new CourseSearch(data).find("psychology")[0].code).toBe("PSY 1101");
  });

  it("finds nothing for nothing", () => {
    expect(codes("  ")).toEqual([]);
    expect(codes("zzz")).toEqual([]);
  });

  it("never throws", () => {
    fc.assert(fc.property(fc.string({ unit: "binary" }), (q) => void codes(q)));
  });
});

describe("words", () => {
  it("packs and unpacks any sorted list", () => {
    const word = fc.stringMatching(/^[a-z0-9]{1,45}$/);
    fc.assert(
      fc.property(fc.uniqueArray(word), (words) => {
        words.sort();
        expect(readWords(writeWords(words))).toEqual(words);
      }),
    );
  });

  it("folds accents, plurals and small words", () => {
    expect(foldWords("Les Études of the graphs, stress")).toEqual(["etude", "graph", "stress"]);
    expect(slugify("Zoé O'Brien-Roy ")).toBe("zoe-o-brien-roy");
  });

  it("finds descriptions by the rarest words", () => {
    const search = new DescriptionSearch({
      courses: ["A 1", "B 2", "C 3"],
      words: writeWords(["graph", "logic", "proof"]),
      uses: [[0, 1, 1], [1], [1, 1]],
    });
    expect(search.find("logic proofs")).toEqual(["B 2", "C 3"]);
    expect(search.find("grap")).toEqual(["A 1", "B 2", "C 3"]);
  });

  it("knows one-letter typos", () => {
    expect(isTypo("algebra", "algbera")).toBe(true);
    expect(isTypo("algebra", "algera")).toBe(true);
    expect(isTypo("algebra", "algxbxa")).toBe(false);
  });
});

it("normalizes codes", () => {
  expect(normalizeCode(" csi2110 ")).toBe("CSI 2110");
  expect(normalizeCode("comp-1405a")).toBe("COMP 1405A");
  expect(normalizeCode("what")).toBe("what");
});

describe("termOf", () => {
  it("leaves out the breaks that a subject does not have", () => {
    const all = { from: "2027-04-02", to: "2027-04-02", name: "Good Friday", nameFr: "" };
    const some = { from: "2027-02-15", to: "2027-02-19", name: "Reading week", nameFr: "" };
    const term = { breaks: [all, { ...some, except: ["PED"] }] } as unknown as Term;
    expect(termOf(term, "PED 3141").breaks).toEqual([all]);
    expect(termOf(term, "CSI 2110")).toBe(term);
  });
});
