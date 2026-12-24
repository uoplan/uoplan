/** Grades and student surveys. */

import { LETTER_POINTS, LETTERS, SURVEY_TOPICS } from "@uoplan/data/schema";
import type { Centi, GradeRow, SurveyRow, SurveyTopic } from "@uoplan/data/schema";
import type { SourceSurveys } from "./source.ts";

/** Adds up letter counts into an average. */
export class Average {
  students = 0;
  private points = 0;

  add(counts: readonly number[]): this {
    for (const [i, n] of counts.entries()) {
      this.students += n;
      this.points += n * LETTER_POINTS[i];
    }
    return this;
  }

  get value(): Centi {
    return this.students === 0 ? 0 : Math.round((this.points / this.students) * 100);
  }
}

export function gradeRow(
  term: string,
  professors: number[],
  distribution: Record<string, number>,
): GradeRow | null {
  const counts = LETTERS.map((letter) => distribution[letter] ?? 0);
  // The university counts an incomplete (EIN) and an absence (ABS) as an F.
  counts[LETTERS.indexOf("F")] += (distribution.EIN ?? 0) + (distribution.ABS ?? 0);
  const dropped = distribution.DR ?? 0;
  const all = Object.values(distribution).reduce((a, b) => a + b, 0);
  const other = all - dropped - counts.reduce((a, b) => a + b, 0);
  if (all === 0) return null;
  while (counts.at(-1) === 0) counts.pop();
  if (other > 0) return [term, professors, counts, dropped, other];
  return dropped > 0 ? [term, professors, counts, dropped] : [term, professors, counts];
}

/** The questions changed wording over the years; both wordings share a topic. */
const TOPIC_OF_QUESTION: [RegExp, SurveyTopic][] = [
  [/as a teacher is/, "teaching"],
  [/conveys the subject/, "clear"],
  [/well prepared/, "prepared"],
  [/teaching is stimulating/, "stimulating"],
  [/feedback (on assignments|contributes)/, "feedback"],
  [/available to address/, "available"],
  [/shows respect/, "respect"],
  [/course is well organized/, "organized"],
  [/expectations .*clear/, "expectations"],
  [/closely reflect/, "tests"],
  [/learned a lot/, "learned"],
  [/methods used in the course/, "methods"],
  [/apply the knowledge/, "useful"],
  [/^Overall/, "overall"],
  [/recommend this course/, "recommend"],
  [/workload/, "workload"],
];

export function surveyTopic(question: string): SurveyTopic | undefined {
  return TOPIC_OF_QUESTION.find(([pattern]) => pattern.test(question))?.[1];
}

const NO_ANSWER = /not applicable|no feedback|no classroom/;

/**
 * Out of 5, from answers listed best first. The average in the report itself counts "No
 * feedback" as the worst answer, and gives four answers 5 to 2 points, but five 5 to 1.
 */
export function answerAverage(options: { label: string; count: number | null }[]): number | null {
  const answers = options.filter((o) => !NO_ANSWER.test(o.label));
  const total = answers.reduce((sum, o) => sum + (o.count ?? 0), 0);
  if (answers.length < 2 || total === 0) return null;
  const points = answers.reduce(
    (sum, o, i) => sum + (o.count ?? 0) * (5 - (i * 4) / (answers.length - 1)),
    0,
  );
  return points / total;
}

type SurveySection = SourceSurveys["courses"][number]["sections"][number];

export function surveyRow(
  term: string,
  professor: number,
  section: SurveySection,
): SurveyRow | null {
  const scores = SURVEY_TOPICS.map(() => 0);
  let answered = 0;
  let invited = 0;
  for (const q of section.questions ?? []) {
    const topic = surveyTopic(q.question);
    if (!topic) continue;
    const average = answerAverage(q.options) ?? q.average;
    if (average === null) continue;
    scores[SURVEY_TOPICS.indexOf(topic)] = Math.round(average * 100);
    answered = Math.max(answered, q.responses ?? 0);
    invited = Math.max(invited, q.registeredStudents ?? 0);
  }
  while (scores.at(-1) === 0) scores.pop();
  return scores.length === 0 ? null : [term, professor, answered, invited, scores];
}

/** One number for a course: the answers about teaching and content, not workload. */
export function surveyScore(rows: readonly SurveyRow[]): number {
  const workload = SURVEY_TOPICS.indexOf("workload");
  let sum = 0;
  let weight = 0;
  for (const [, , answered, , scores] of rows) {
    const asked = scores.filter((s, i) => s > 0 && i !== workload);
    if (asked.length === 0 || answered === 0) continue;
    sum += (asked.reduce((a, b) => a + b, 0) / asked.length) * answered;
    weight += answered;
  }
  return weight === 0 ? 0 : Math.round(sum / weight);
}
