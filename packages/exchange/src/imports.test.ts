// @vitest-environment jsdom
import fc from "fast-check";
import { describe, expect, test } from "vitest";
import { readUEnroll, readUoZone } from "./imports.ts";

describe("uEnroll", () => {
  const data = btoa(JSON.stringify({ CSI2101: ["Z01", "Z00"], junk: ["A00"], "mat 1341": 3 }));
  const sections = [
    { code: "CSI 2101", section: "Z01" },
    { code: "CSI 2101", section: "Z00" },
  ];

  test("reads a link, or only its data", () => {
    const link = `https://uenroll.ca/?term=2265&data=${encodeURIComponent(data)}`;
    expect(readUEnroll(link)).toEqual({ term: "2265", sections });
    expect(readUEnroll(` ${data} `)).toEqual({ sections });
  });

  test("other text gives null, and never an error", () => {
    for (const text of [
      "",
      "https://uenroll.ca/",
      "?data=%",
      btoa("null"),
      btoa("{}"),
      btoa("[1]"),
    ])
      expect(readUEnroll(text)).toBeNull();
    fc.assert(fc.property(fc.string(), (text) => void readUEnroll(text)));
    fc.assert(fc.property(fc.json(), (json) => void readUEnroll(encodeURIComponent(json))));
    const ascii = fc.json({ stringUnit: "grapheme-ascii" });
    fc.assert(fc.property(ascii, (json) => void readUEnroll(btoa(json))));
  });
});

const cells = (values: string[]) =>
  values.map((value) => `<td><span>${value || "&nbsp;"}</span></td>`).join("");
const table = (values: string[]) =>
  `<table class="PSLEVEL3GRID"><tbody><tr>${cells(values)}</tr></tbody></table>`;
const course = (heading: string, status: string, ...rows: string[]) => `
  <table class="PSGROUPBOXWBO"><tbody>
    <tr><td class="PAGROUPDIVIDER">${heading}</td></tr>
    <tr><td>${table([status])}${table(rows.flatMap((row) => row.split("|")))}</td></tr>
  </tbody></table>`;
const DATES = "01/12/2026 - 04/10/2026";

describe("uoZone", () => {
  test("reads the sections a student is enrolled in", () => {
    const page = [
      course(
        "CSI 2132 - Databases I",
        "Enrolled",
        `1234|A00|Lecture|Mo 10:00AM - 11:20AM|TBT 333|Ada Lovelace|${DATES}`,
        `1234|||We 10:00AM - 11:20AM|TBT 333|Ada Lovelace|${DATES}`,
        `1235|A01|Laboratory|Fr 10:00AM - 11:20AM|TBT 333|Staff|${DATES}`,
      ),
      course(
        "MAT 1341 - Linear Algebra",
        "Waiting",
        `5678|B00|Lecture|Tu 1:00PM - 2:20PM|Virtual|Grace Hopper|${DATES}`,
      ),
      course(
        "CSI 4900 - Honours Project",
        "Enrolled",
        `9012|F00|Something new|N/A|N/A|Grace Hopper|${DATES}`,
      ),
    ];
    expect(readUoZone(`<!doctype html><html><body>${page.join("")}</body></html>`)).toEqual({
      term: "2261",
      sections: [
        { code: "CSI 2132", section: "A00", type: "LEC" },
        { code: "CSI 2132", section: "A01", type: "LAB" },
        { code: "CSI 4900", section: "F00" },
      ],
    });
  });

  test("other pages give null, and never an error", () => {
    expect(readUoZone("")).toBeNull();
    fc.assert(fc.property(fc.string(), (html) => void readUoZone(html)));
    fc.assert(
      fc.property(fc.string(), fc.string(), fc.array(fc.string()), (heading, status, classes) => {
        readUoZone(course(heading, status, ...classes));
        readUoZone(course("CSI 2132 - Databases I", "Enrolled", ...classes));
      }),
    );
  });
});
