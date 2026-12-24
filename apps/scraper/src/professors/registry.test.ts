import { describe, expect, it } from "vitest";
import { buildProfessorRegistry, professorFinder } from "./registry.ts";
import type { RegistryInputs } from "./registry.ts";

describe("buildProfessorRegistry", () => {
  const inputs: RegistryInputs = {
    rmp: [
      { name: "Geneviève Tellier", legacyId: 44863, rating: 2.7, numRatings: 27 },
      { name: "Genevieve Tellier", legacyId: 2517780, rating: 2.0, numRatings: 2 },
      { name: "Staff", legacyId: 999, rating: 5, numRatings: 1 },
    ],
    grades: [{ name: "Andrea Siebra Vinet" }, { name: "Andréa Vinet" }],
    schedules: ["Alain Saint-Amant", "Alain St-Amant", "Staff"],
    feedback: ["Geneviève Tellier"],
  };

  it("merges variants and combines RMP reviews (response-weighted)", () => {
    const registry = buildProfessorRegistry(inputs);
    const tellier = registry.find((e) => e.slug === "genevieve-tellier");
    expect(tellier).toBeDefined();
    expect(tellier!.legacyIds).toEqual([44863, 2517780]);
    // (2.7*27 + 2.0*2) / 29 = 2.65 -> 2.7 (1 dp)
    expect(tellier!.rating).toBe(2.7);
    expect(tellier!.numRatings).toBe(29);
    expect(tellier!.name).toBe("Geneviève Tellier");
  });

  it("drops Staff/placeholder names", () => {
    const registry = buildProfessorRegistry(inputs);
    expect(registry.some((e) => /staff/i.test(e.name))).toBe(false);
  });

  it("merges hyphen/particle surnames and picks the fullest name", () => {
    const registry = buildProfessorRegistry(inputs);
    const vinet = registry.find((e) => e.slug.startsWith("andrea") && e.slug.endsWith("vinet"));
    expect(vinet?.name).toBe("Andrea Siebra Vinet");
    const amant = registry.find((e) => e.slug === "alain-saint-amant");
    expect(amant).toBeDefined();
    expect(amant!.aliases).toContain("Alain St-Amant");
  });

  it("finds by name and by number", () => {
    const registry = buildProfessorRegistry(inputs);
    const find = professorFinder(registry);
    const idx = registry.findIndex((e) => e.slug === "genevieve-tellier");
    expect(find("Genevieve Tellier")).toBe(idx);
    expect(find("Unknown", 2517780)).toBe(idx);
    expect(find("Staff")).toBeNull();
  });

  const names = (...schedules: string[]) =>
    buildProfessorRegistry({ rmp: [], grades: [], schedules, feedback: [] }).map((e) => e.name);

  it("keeps people with other double first names apart", () => {
    expect(
      names("Jean-Pierre Couture", "Jean-François Couture", "Jean-F. Couture", "Jean Couture"),
    ).toEqual(["Jean Couture", "Jean-François Couture", "Jean-Pierre Couture"]);
    expect(names("Jean Stéphane Roy", "Jean Francois Roy")).toHaveLength(2);
    expect(names("Marc-Henry Pierre", "Marc St-Pierre")).toHaveLength(2);
  });

  it("joins a double first name with a short one when there is no doubt", () => {
    expect(names("Marc-Alexandre Roy", "Marc Roy")).toEqual(["Marc-Alexandre Roy"]);
  });

  it("joins names in another order or with other spaces", () => {
    expect(names("Jaskolka Jason", "Jason Jaskolka", "Jason Lee")).toEqual([
      "Jason Jaskolka",
      "Jason Lee",
    ]);
    expect(names("Lina AlHassan", "Lina Al Hassan")).toEqual(["Lina Al Hassan"]);
  });

  it("reads lost accents only when that is a known name", () => {
    expect(names("Andreacute Vellino", "André Vellino")).toEqual(["André Vellino"]);
    expect(names("Sam Dacirco")).toEqual(["Sam Dacirco"]);
  });
});

describe("professorFinder", () => {
  it("keeps the raw spelling resolvable", () => {
    const registry = buildProfessorRegistry({
      rmp: [],
      grades: [],
      schedules: ["Hind Moutai x", "Hind Moutai"],
      feedback: [],
    });
    expect(registry).toHaveLength(1);
    expect(registry[0].name).toBe("Hind Moutai");
    expect(professorFinder(registry)("Hind Moutai x")).toBe(0);
  });

  it("knows two people with the same first and last word apart", () => {
    const registry = buildProfessorRegistry({
      rmp: [],
      grades: [],
      schedules: ["Jean-Pierre Couture", "Jean-François Couture"],
      feedback: [],
    });
    const find = professorFinder(registry);
    expect(registry[find("Jean Pierre Couture")!].name).toBe("Jean-Pierre Couture");
    expect(registry[find("Jean-Francois Couture")!].name).toBe("Jean-François Couture");
  });
});
