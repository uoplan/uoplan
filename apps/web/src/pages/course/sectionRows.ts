import type { Section } from "@uoplan/data/schema";

export interface SectionRow {
  /** Usually a lecture. */
  main: Section;
  /** What a student takes with it, one of each type: labs, tutorials… */
  others: { type: string; choices: Section[] }[];
}

/** Puts the labs and tutorials of a course beside the lectures they go with. */
export function sectionRows(sections: readonly Section[]): SectionRow[] {
  const types = [...new Set(sections.map((s) => s.type))];
  const mainType = types.includes("LEC") ? "LEC" : types[0];
  const goesWith = (main: Section, other: Section) =>
    !main.groups || !other.groups || other.groups.some((group) => main.groups?.includes(group));
  return sections
    .filter((s) => s.type === mainType)
    .map((main) => ({
      main,
      others: types.flatMap((type) => {
        if (type === mainType) return [];
        const choices = sections.filter((s) => s.type === type && goesWith(main, s));
        return choices.length > 0 ? [{ type, choices }] : [];
      }),
    }));
}
