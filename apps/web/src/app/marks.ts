/** Averages of grades and of student surveys. */

import { LETTER_POINTS, SURVEY_TOPICS } from "@uoplan/data/schema";
import type { Centi, GradeRow, SurveyRow, SurveyTopic, TermId } from "@uoplan/data/schema";

/** Adds up letter counts, each in the order of `LETTERS`. */
export function addCounts(rows: readonly (readonly number[])[]): number[] {
  return LETTER_POINTS.map((_, i) => rows.reduce((sum, counts) => sum + (counts[i] ?? 0), 0));
}

export const studentsIn = (counts: readonly number[]): number =>
  counts.reduce((sum, n) => sum + n, 0);

/** 0 when there are no grades. */
export function averageOf(counts: readonly number[]): Centi {
  const students = studentsIn(counts);
  const points = counts.reduce((sum, n, i) => sum + n * LETTER_POINTS[i], 0);
  return students === 0 ? 0 : Math.round((points / students) * 100);
}

/** The average of averages, each counted as often as it has students. */
export function weighted(parts: readonly (readonly [average: number, students: number])[]): Centi {
  const students = parts.reduce((sum, [, n]) => sum + n, 0);
  const points = parts.reduce((sum, [average, n]) => sum + average * n, 0);
  return students === 0 ? 0 : Math.round(points / students);
}

/** Each surveyed topic's average out of 5, times 100. */
export function topicAverages(rows: readonly SurveyRow[]): [SurveyTopic, Centi][] {
  return SURVEY_TOPICS.flatMap((topic, i): [SurveyTopic, Centi][] => {
    const answers = rows.flatMap(([, , answered, , scores]): [number, number][] =>
      scores[i] ? [[scores[i], answered]] : [],
    );
    const average = weighted(answers);
    return average > 0 ? [[topic, average]] : [];
  });
}

/** One number for a set of surveys, out of 5, times 100. A heavy workload is neither good nor bad. */
export function surveyAverage(rows: readonly SurveyRow[]): Centi {
  return weighted(
    rows.flatMap(([, , answered, , scores]): [number, number][] => {
      const asked = scores.filter((s, i) => s > 0 && SURVEY_TOPICS[i] !== "workload");
      return asked.length > 0 ? [[asked.reduce((a, b) => a + b, 0) / asked.length, answered]] : [];
    }),
  );
}

/** Groups rows of grades or surveys by their term, oldest first. */
export function byTerm<Row extends GradeRow | SurveyRow>(rows: readonly Row[]): [string, Row[]][] {
  const terms = new Map<string, Row[]>();
  for (const row of rows) terms.set(row[0], [...(terms.get(row[0]) ?? []), row]);
  return [...terms].sort(([a], [b]) => (a < b ? -1 : 1));
}

export interface TermGrades {
  term: TermId;
  /** In the order of `LETTERS`. */
  counts: number[];
}

/** One entry for each term with grades, oldest first. */
export const termGrades = (rows: readonly GradeRow[]): TermGrades[] =>
  byTerm(rows)
    .map(([term, list]) => ({ term, counts: addCounts(list.map((row) => row[2])) }))
    .filter(({ counts }) => studentsIn(counts) > 0);
