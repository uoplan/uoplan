import { describe, expect, it } from "vitest";
import { normalizeTermName, parseTermDropdown } from "./terms.ts";

describe("normalizeTermName", () => {
  it("collapses Spring/Summer to Summer", () => {
    expect(normalizeTermName("2026 Spring/Summer Term")).toBe("2026 Summer Term");
  });

  it("tolerates spacing around the slash and is case-insensitive", () => {
    expect(normalizeTermName("2026 spring / summer Term")).toBe("2026 Summer Term");
  });

  it("leaves other term names unchanged", () => {
    expect(normalizeTermName("2026 Fall Term")).toBe("2026 Fall Term");
    expect(normalizeTermName("2027 Winter Term")).toBe("2027 Winter Term");
  });
});

describe("parseTermDropdown", () => {
  it("extracts term IDs and names from a select element", () => {
    const html = `
      <select id="CLASS_SRCH_WRK2_STRM$35$">
        <option value="">Select a term</option>
        <option value="2261">2026 Winter Term</option>
        <option value="2265">2026 Spring/Summer Term</option>
      </select>
    `;
    expect(parseTermDropdown(html)).toEqual([
      { termId: "2261", name: "2026 Winter Term" },
      { termId: "2265", name: "2026 Summer Term" },
    ]);
  });

  it("skips blank option values", () => {
    const html = `
      <select id="CLASS_SRCH_WRK2_STRM$35$">
        <option value=""> </option>
        <option value="2261">2026 Winter Term</option>
      </select>
    `;
    expect(parseTermDropdown(html)).toEqual([{ termId: "2261", name: "2026 Winter Term" }]);
  });

  it("deduplicates by termId", () => {
    const html = `
      <select id="CLASS_SRCH_WRK2_STRM$35$">
        <option value="2261">2026 Winter Term</option>
        <option value="2261">2026 Winter Term (duplicate)</option>
      </select>
    `;
    expect(parseTermDropdown(html)).toHaveLength(1);
  });

  it("returns empty array when select element is missing", () => {
    expect(parseTermDropdown("<html></html>")).toEqual([]);
  });
});
