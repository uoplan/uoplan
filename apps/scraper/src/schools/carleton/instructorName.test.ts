import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { buildProfessorRegistry } from "../../professors/registry.ts";
import { firstNameFirst } from "./instructorName.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES = path.join(__dirname, "__fixtures__");

describe("firstNameFirst", () => {
  it("passes through a well-formed 'First Last' name unchanged", () => {
    expect(firstNameFirst("John Smith")).toBe("John Smith");
  });

  it("converts 'Surname, First' to 'First Surname'", () => {
    expect(firstNameFirst("Smith, John")).toBe("John Smith");
  });

  it("converts 'Surname, First Middle' to 'First Middle Surname'", () => {
    expect(firstNameFirst("Doe, Jane Marie")).toBe("Jane Marie Doe");
  });

  it("title-cases a fully lowercase surname token (data anomaly)", () => {
    // Banner sometimes emits 'smith, John' instead of 'Smith, John'
    expect(firstNameFirst("smith, John")).toBe("John Smith");
  });

  it("title-cases a fully lowercase given token (data anomaly)", () => {
    expect(firstNameFirst("Smith, john")).toBe("John Smith");
  });

  it("title-cases fully-lowercase 'Last, First' where both tokens are lowercase", () => {
    // 'smith, john' (all-lowercase Banner anomaly) → title-case both tokens
    expect(firstNameFirst("smith, john")).toBe("John Smith");
  });

  it("preserves intentional mixed-case like MacNeil", () => {
    expect(firstNameFirst("MacNeil, James")).toBe("James MacNeil");
  });

  it("preserves hyphenated surnames", () => {
    expect(firstNameFirst("Saint-Amant, Alain")).toBe("Alain Saint-Amant");
  });

  it("handles leading/trailing whitespace", () => {
    expect(firstNameFirst("  Smith, John  ")).toBe("John Smith");
  });

  it("handles extra internal spaces", () => {
    expect(firstNameFirst("Smith,  John")).toBe("John Smith");
  });

  it("returns empty string for empty input", () => {
    expect(firstNameFirst("")).toBe("");
    expect(firstNameFirst("   ")).toBe("");
  });
});

describe("Carleton professor name matching", () => {
  it("matches a 'Surname, First' schedule instructor to its RMP entry", () => {
    // Simulate: schedule has 'Smith, John', RMP has 'John Smith'
    const registry = buildProfessorRegistry({
      rmp: [{ name: "John Smith", legacyId: 101, rating: 4.2, numRatings: 15 }],
      grades: [],
      schedules: [firstNameFirst("Smith, John")],
      feedback: [],
    });
    const entry = registry.find((e) => e.slug === "john-smith");
    expect(entry).toBeDefined();
    // Rating preserved — both strings collapse to the same match key after normalisation
    expect(entry?.rating).toBe(4.2);
  });

  it("matches a lowercase-surname anomaly after normalisation", () => {
    // 'smith, john' (all-lowercase Banner anomaly) → normalises to 'John Smith'
    // professorMatchKey('John Smith') === 'john|smith' === professorMatchKey('John Smith')
    const registry = buildProfessorRegistry({
      rmp: [{ name: "John Smith", legacyId: 101, rating: 4.2, numRatings: 15 }],
      grades: [],
      schedules: [firstNameFirst("smith, john")],
      feedback: [],
    });
    const entry = registry.find((e) => e.slug === "john-smith");
    expect(entry).toBeDefined();
    expect(entry?.rating).toBe(4.2);
  });

  it("loads the sample RMP fixture and builds a registry", () => {
    const fixture = JSON.parse(
      readFileSync(path.join(FIXTURES, "ratemyprofessors.sample.json"), "utf-8"),
    ) as {
      professors: Array<{
        name: string;
        legacyId: number;
        rating: number | null;
        numRatings: number;
      }>;
    };
    const registry = buildProfessorRegistry({
      rmp: fixture.professors,
      grades: [],
      schedules: [],
      feedback: [],
    });
    expect(registry.length).toBe(fixture.professors.length);
    const smith = registry.find((e) => e.slug === "john-smith");
    expect(smith).toBeDefined();
    expect(smith?.rating).toBe(4.2);
    expect(smith?.numRatings).toBe(15);
    // Professor with null rating must not emit a rating field
    const vargas = registry.find((e) => e.slug === "carlos-vargas");
    expect(vargas).toBeDefined();
    expect(vargas?.rating).toBeUndefined();
  });
});
