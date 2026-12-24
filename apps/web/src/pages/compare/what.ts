/** What is compared, as the address says it: /explore/compare/courses?ids=csi-2110,csi-2132 */

export type What = "courses" | "professors" | "disciplines" | "faculties";

export const WHATS: readonly What[] = ["courses", "professors", "disciplines", "faculties"];

/** More would not fit side by side. */
export const MOST = 4;

/** Older addresses had the word in the singular. */
const SINGULAR: Record<What, string> = {
  courses: "course",
  professors: "professor",
  disciplines: "discipline",
  faculties: "faculty",
};

export const whatOf = (word: string): What | undefined =>
  WHATS.find((what) => what === word || SINGULAR[what] === word);

export function idsOf(text = ""): string[] {
  const ids = text.split(",").map((id) => id.trim());
  return [...new Set(ids)].filter(Boolean).slice(0, MOST);
}
