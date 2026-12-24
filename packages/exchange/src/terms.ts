import type { TermId } from "@uoplan/data/schema";

/** The month in which a season's term starts. */
export type TermMonth = 1 | 5 | 9;

/** The school's own numbering: winter 2027 is "2271", fall 2026 is "2269". */
export const termId = (year: number, month: TermMonth): TermId =>
  String((year - 1800) * 10 + month);

export const termOfMonth = (month: number): TermMonth => (month < 5 ? 1 : month < 9 ? 5 : 9);
