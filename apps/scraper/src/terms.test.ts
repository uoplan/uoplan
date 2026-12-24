import { describe, expect, it } from "vitest";
import { findNewTerms, sameTerms, sortTerms } from "./terms.ts";

describe("sortTerms", () => {
  it("sorts by termId", () => {
    const terms = [
      { termId: "2269", name: "2026 Fall Term" },
      { termId: "2261", name: "2026 Winter Term" },
    ];
    expect(sortTerms(terms)).toEqual([
      { termId: "2261", name: "2026 Winter Term" },
      { termId: "2269", name: "2026 Fall Term" },
    ]);
  });
});

describe("findNewTerms", () => {
  it("returns only term IDs not in known list", () => {
    const known = [
      { termId: "2261", name: "2026 Winter Term" },
      { termId: "2265", name: "2026 Spring/Summer Term" },
    ];
    const current = [
      { termId: "2265", name: "2026 Spring/Summer Term" },
      { termId: "2269", name: "2026 Fall Term" },
    ];
    expect(findNewTerms(known, current)).toEqual([{ termId: "2269", name: "2026 Fall Term" }]);
  });

  it("returns empty when all current terms are known", () => {
    const known = [{ termId: "2261", name: "2026 Winter Term" }];
    expect(findNewTerms(known, known)).toEqual([]);
  });
});

describe("sameTerms", () => {
  it("is true for same terms in different order", () => {
    const a = [
      { termId: "2261", name: "2026 Winter Term" },
      { termId: "2265", name: "2026 Spring/Summer Term" },
    ];
    const b = [
      { termId: "2265", name: "2026 Spring/Summer Term" },
      { termId: "2261", name: "2026 Winter Term" },
    ];
    expect(sameTerms(a, b)).toBe(true);
  });

  it("is false when a term was removed", () => {
    const known = [
      { termId: "2261", name: "2026 Winter Term" },
      { termId: "2265", name: "2026 Spring/Summer Term" },
    ];
    const current = [{ termId: "2265", name: "2026 Spring/Summer Term" }];
    expect(sameTerms(known, current)).toBe(false);
  });

  it("is false when a term name changed", () => {
    const known = [{ termId: "2261", name: "2026 Winter Term" }];
    const current = [{ termId: "2261", name: "2026 Winter Session" }];
    expect(sameTerms(known, current)).toBe(false);
  });

  it("detects replacement: known A,B,C vs current B,C,D — only D is new", () => {
    const known = [
      { termId: "2261", name: "2026 Winter Term" },
      { termId: "2265", name: "2026 Spring/Summer Term" },
      { termId: "2269", name: "2026 Fall Term" },
    ];
    const current = [
      { termId: "2265", name: "2026 Spring/Summer Term" },
      { termId: "2269", name: "2026 Fall Term" },
      { termId: "2271", name: "2027 Winter Term" },
    ];
    expect(sameTerms(known, current)).toBe(false);
    expect(findNewTerms(known, current)).toEqual([{ termId: "2271", name: "2027 Winter Term" }]);
  });
});
