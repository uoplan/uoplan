import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import fc from "fast-check";
import { describe, expect, test, vi } from "vitest";
import { parseTranscript, readTranscript } from "./transcript.ts";
import type { TextItem } from "./transcript.ts";

vi.mock("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url", () => {
  const { resolve } = createRequire(import.meta.url);
  return { default: pathToFileURL(resolve("pdfjs-dist/legacy/build/pdf.worker.min.mjs")).href };
});

// pdf.js wants this when it loads, though only drawing uses it. Node does not have it.
vi.stubGlobal("DOMMatrix", class {});

/** Lays rows of cells out on a page. */
const page = (rows: string[][]): TextItem[] =>
  rows.flatMap((cells, row) =>
    cells.map((text, column) => ({ text, x: 40 + column * 80, y: 40 + row * 16 })),
  );
const HEADINGS = ["Course", "Description", "Grade", "Earned", "Average", "Size"];

const FIRST = page([
  ["Start of Transcript"],
  ["2022 Fall Term"],
  ["Honours Bachelor of Science"],
  ["Transfer Credits"],
  ["OPT", "1XXX", "Optional course", "3.00"],
  ["MAT", "1339", "Functions", "CR", "3.00"],
  HEADINGS,
  ["ADM", "1100", "Introduction to Business", "B+", "3.00", "B", "240"],
  ["ITD", "1100", "UO-Academic Integrity", "S", "CR"],
  ["PHY", "1121", "Fundamentals of Physics", "F", "0.00", "C+", "310"],
  ["CHM", "1311", "Principles of Chemistry", "DR", "0.00"],
  ["TGPA", "9.40", "Total", "9.00"],
]);
const SECOND = page([
  ["2024 Spring/Summer Term"],
  ["Honours Bachelor of Science in"],
  ["Computer Science with Minor in Mathematics"],
  HEADINGS,
  ["CGI", "2901", "Co-op Work Term", "P", "3.00"],
  ["CSI 2110", "Data Structures and Algorithms"],
]);

describe("transcript text", () => {
  test("gives each course its term, grade and status", () => {
    expect(parseTranscript([FIRST, SECOND])).toEqual({
      program: "Honours Bachelor of Science in Computer Science with Minor in Mathematics",
      startYear: 2022,
      courses: [
        { code: "OPT 1XXX", term: "2229", credits: 3, status: "transfer" },
        { code: "MAT 1339", term: "2229", grade: "CR", credits: 3, status: "transfer" },
        { code: "ADM 1100", term: "2229", grade: "B+", credits: 3, status: "passed" },
        { code: "PHY 1121", term: "2229", grade: "F", credits: 0, status: "failed" },
        { code: "CGI 2901", term: "2245", grade: "P", credits: 3, status: "passed" },
        { code: "CSI 2110", term: "2245", status: "inProgress" },
      ],
    });
  });

  test("after transferred credits, a course without a grade is in progress", () => {
    const { courses } = parseTranscript([
      page([
        ["2026 Fall Term"],
        ["Transfer Credits"],
        HEADINGS,
        ["MAT", "1341", "Linear Algebra", "3.00"],
        HEADINGS,
        ["CSI", "2110", "Data Structures"],
      ]),
    ]);
    expect(courses.map((c) => c.status)).toEqual(["transfer", "inProgress"]);
  });

  test("reads French terms", () => {
    const { courses, program, startYear } = parseTranscript([
      page([
        ["Trimestre d’hiver 2023"],
        ["Baccalauréat ès sciences"],
        ["Cours", "Description", "Note"],
        ["ADM", "1500", "Introduction à la gestion", "A-", "3.00"],
        ["Printemps/Été 2023"],
        ["MAT", "1741", "Algèbre linéaire", "A", "3.00"],
      ]),
    ]);
    expect(courses.map((c) => [c.code, c.term])).toEqual([
      ["ADM 1500", "2231"],
      ["MAT 1741", "2235"],
    ]);
    expect(program).toBe("Baccalauréat ès sciences");
    expect(startYear).toBe(2022);
  });

  test("copes with lines in one piece, uneven heights and any order of the text", () => {
    const items = [
      { text: "CSI 2101 Discrete Structures in C A+ 3.00", x: 40, y: 80 },
      { text: "2110", x: 120, y: 98 },
      { text: "Data Structures", x: 200, y: 100 },
      { text: "csi", x: 40, y: 99 },
      { text: "Start of Transcript 2025 Winter", x: 40, y: 40 },
    ];
    expect(parseTranscript([items])).toEqual({
      startYear: 2024,
      courses: [
        { code: "CSI 2101", term: "2251", grade: "A+", credits: 3, status: "passed" },
        { code: "CSI 2110", term: "2251", status: "inProgress" },
      ],
    });
  });

  test("never fails", () => {
    const words = fc.constantFrom("2022 Fall Term", "CSI", "2110", "A+", "3.00", "Course", "1XXX");
    const item = fc.record({
      text: fc.oneof(words, fc.string({ unit: "binary" })),
      x: fc.double(),
      y: fc.double(),
    });
    fc.assert(fc.property(fc.array(fc.array(item)), (pages) => void parseTranscript(pages)));
    expect(parseTranscript([])).toEqual({ courses: [] });
  });
});

/** The smallest PDF that shows these texts, with y counted from the bottom as PDFs do. */
function pdf(items: TextItem[]): ArrayBuffer {
  const shown = items.map(({ text, x, y }) => `1 0 0 1 ${x} ${792 - y} Tm (${text}) Tj`);
  const content = `BT /F1 10 Tf\n${shown.join("\n")}\nET`;
  const objects = [
    "<</Type/Catalog/Pages 2 0 R>>",
    "<</Type/Pages/Kids[3 0 R]/Count 1>>",
    "<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>",
    `<</Length ${content.length}>>stream\n${content}\nendstream`,
    "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>",
  ];
  let file = "%PDF-1.4\n";
  const offsets = objects.map((object, i) => {
    const offset = file.length;
    file += `${i + 1} 0 obj${object}endobj\n`;
    return `${String(offset).padStart(10, "0")} 00000 n \n`;
  });
  const table = `xref\n0 6\n0000000000 65535 f \n${offsets.join("")}`;
  const end = `trailer<</Size 6/Root 1 0 R>>\nstartxref\n${file.length}\n%%EOF`;
  return new TextEncoder().encode(file + table + end).buffer as ArrayBuffer;
}

describe("transcript PDF", () => {
  // Wide columns, so that the texts do not run into each other.
  const wide = SECOND.map((item) => ({ ...item, x: item.x * (item.x > 40 ? 1.5 : 1) }));

  test("reads the same as its text", async () => {
    const file = pdf(wide);
    expect(await readTranscript(file)).toEqual(parseTranscript([SECOND]));
    expect(file.byteLength).toBeGreaterThan(0);
  });

  test("fails on a file that is no PDF", async () => {
    await expect(readTranscript(new ArrayBuffer(8))).rejects.toThrow();
  });
});
