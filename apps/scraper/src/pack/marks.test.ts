import { expect, it } from "vitest";
import { reportAverage, surveyRow, surveyTopic } from "./marks.ts";

const question = (text: string, average: number) => ({
  question: text,
  average,
  registeredStudents: 20,
  responses: 10,
  options: [],
});

it("brings averages of four answers to the scale of five", () => {
  const old = "The course is well organized";
  expect(reportAverage(old, 5)).toBe(5);
  expect(reportAverage(old, 3.5)).toBe(3);
  expect(reportAverage(old, 2)).toBe(1);
  // "No feedback" counted as 1.
  expect(reportAverage("The professor's feedback on assignments and/or exams is", 1)).toBe(1);
});

it.each([
  "The course is well organized.",
  "I have learned a lot in this course.",
  "The professor is available to address questions outside of class.",
  "Assignments and/or exams closely reflect what is covered in class.",
  "I find the professor well prepared for class",
  "Overall, I find this course",
])("leaves the average of five answers: %s", (text) => {
  expect(reportAverage(text, 3.5)).toBe(3.5);
});

it("averages two questions about one topic", () => {
  const instructions = "Instructions for completing activities and assignments are clear.";
  expect(surveyTopic(instructions)).toBe("expectations");
  const questions = [
    question("Course expectations are clearly explained.", 4),
    question(instructions, 3),
  ];
  const row = surveyRow("2261", 7, { section: "A", professor: "", questions });
  expect(row).toEqual(["2261", 7, 10, 20, [0, 0, 0, 0, 0, 0, 0, 0, 350]]);
});
