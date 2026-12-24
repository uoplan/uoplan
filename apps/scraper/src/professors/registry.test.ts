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

describe("people with similar names", () => {
  let lastId = 1;
  const rated = (name: string) => ({ name, legacyId: lastId++, rating: 4, numRatings: 10 });
  /** `taught` has the sections of each subject, by name. */
  const registry = (
    taught: Record<string, Record<string, number>>,
    rmp: ReturnType<typeof rated>[] = [],
  ) =>
    buildProfessorRegistry({
      rmp,
      grades: [],
      schedules: Object.keys(taught),
      feedback: [],
      subjects: new Map(Object.entries(taught).map(([n, s]) => [n, new Map(Object.entries(s))])),
    });
  const others = Object.fromEntries(
    Array.from({ length: 500 }, (_, i) => [`First${i} Last${i}`, { ZZZ: 9 }]),
  );
  const show = (all: ReturnType<typeof registry>) =>
    all.filter((p) => !p.name.startsWith("First")).map((p) => [p.name, p.numRatings ?? 0]);

  it("joins a double first name with a short one only for mostly the same subjects", () => {
    const tremblay = { "André Tremblay": { SOC: 24, CHG: 6 }, "André-Yves Tremblay": { CHG: 6 } };
    expect(show(registry(tremblay, [rated("André Tremblay")]))).toEqual([
      ["André Tremblay", 10],
      ["André-Yves Tremblay", 0],
    ]);
    const prudhomme = {
      "Marc Prudhomme": { ECO: 91 },
      "Marc Prud'Homme": { PED: 2 },
      "Marc-Alexandre Prud'Homme": { PED: 3 },
    };
    expect(show(registry(prudhomme))).toHaveLength(2);
    expect(show(registry({ "Jo-Ann Roy": { HIS: 3 }, "Jo Roy": { HIS: 4 } }))).toHaveLength(1);
  });

  it("joins names in another order when only one of them teaches", () => {
    const rmp = [rated("Alain Saint-Amant"), rated("St-Amant Alain")];
    expect(show(registry({ "Alain St-Amant": { CHM: 5 } }, rmp))).toEqual([
      ["Alain Saint-Amant", 20],
    ]);
    expect(show(registry({}, [rated("Anthony James"), rated("James Anthony")]))).toHaveLength(2);
  });

  it("shows the order the school uses and keeps the address", () => {
    const [ika] = registry({ "Lavagnon Ika": { ADM: 9 }, "Ika Roy": { ADM: 1 } }, [
      rated("Ika Lavagnon"),
    ]);
    expect(ika).toMatchObject({ name: "Lavagnon Ika", slug: "ika-lavagnon" });
    expect(ika.aliases).toEqual(["Ika Lavagnon", "Lavagnon Ika"]);
  });

  it("joins a second surname in the same subject, or with a rare name", () => {
    expect(
      show(registry({ "Pascale Dangoisse": { CMN: 9 }, "Pascale Dangoisse Matecki": { CMN: 18 } })),
    ).toEqual([["Pascale Dangoisse Matecki", 0]]);
    expect(
      show(registry({ "Claude Denis": { SOC: 9 }, "Claude Denis Roy": { ELG: 4 } })),
    ).toHaveLength(2);
    const yamb = { ...others, "Gervais Yamb": { PHI: 75 } };
    expect(show(registry(yamb, [rated("Gervais Yamb Desire")]))).toEqual([["Gervais Yamb", 10]]);
    // Which of the two would it be?
    const two = { ...yamb, "Gervais Yamb Roy": { PHI: 2 } };
    expect(show(registry(two, [rated("Gervais Yamb Desire")]))).toHaveLength(3);
  });

  it("joins a rare misspelling in the same subject", () => {
    expect(
      show(registry({ "Sophie Thériaul": { PHT: 1 }, "Sophie Thériault": { PHT: 12 } })),
    ).toEqual([["Sophie Thériault", 0]]);
    expect(
      show(registry({ "Cristina Martinez": { ART: 25 }, "Christina Martinez": { ART: 24 } })),
    ).toHaveLength(2);
    expect(show(registry({ "James Allan": { PSY: 1 }, "James Allen": { ENG: 20 } }))).toHaveLength(
      2,
    );
  });

  it("keeps old addresses", () => {
    const all = registry({ "Greg Silasi": { MED: 2 } }, [
      rated("Andreacute Vellino"),
      rated("André Vellino"),
    ]);
    expect(all.map((p) => p.aliases)).toEqual([["Andreacute Vellino"], ["Gergely Silasi"]]);
  });

  it("does not take TBD for a person", () => {
    expect(registry({ TBD: { LAW: 9 }, Staff: {} })).toEqual([]);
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
