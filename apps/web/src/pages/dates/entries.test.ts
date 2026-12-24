import type { ImportantDate } from "@uoplan/data/schema";
import { expect, test } from "vitest";
import { currentTerm, daysUntil, entriesOf, isOver, splitTopic, today } from "./entries.ts";

const words = { begin: "Classes begin", end: "Last day of classes", makeup: "Make-up classes" };
const date = (more: Partial<ImportantDate>): ImportantDate => ({
  id: "winter:enrolment:g0:r1",
  topic: "Family Day",
  text: "February 15",
  from: "2027-02-15",
  to: "2027-02-15",
  category: "breaks",
  effect: "no_classes",
  ...more,
});

test("a topic is split into a title and details", () => {
  expect(splitTopic("Holiday break. University is closed.")).toEqual({
    title: "Holiday break",
    detail: "University is closed.",
  });
  expect(splitTopic("First day to enrol (students — second year) (with 24 units)")).toEqual({
    title: "First day to enrol",
    detail: "Students, second year. With 24 units.",
  });
  expect(splitTopic("Last day to withdraw (no credit). Ask first.")).toEqual({
    title: "Last day to withdraw",
    detail: "No credit. Ask first.",
  });
  // Without these words in the middle it would mean something else.
  const middle = "Last day for changes (including auditing) in fall courses";
  expect(splitTopic(middle)).toEqual({ title: middle, detail: "" });
  expect(splitTopic("Closed from 5 p.m. until Monday").title).toBe(
    "Closed from 5 p.m. until Monday",
  );
});

test("the period of classes becomes its first and last day", () => {
  const classes = date({
    topic: "Courses (Session A)",
    from: "2027-05-03",
    to: "2027-07-23",
    effect: "structural",
  });
  expect(entriesOf([classes, date({ id: "whole:r0", effect: "structural" })], words)).toEqual([
    { id: `${classes.id}:begin`, title: "Classes begin", detail: "Session A.", from: "2027-05-03" },
    {
      id: `${classes.id}:end`,
      title: "Last day of classes",
      detail: "Session A.",
      from: "2027-07-23",
    },
  ]);
});

test("only the course dates say when classes begin and end", () => {
  const welcome = (topic: string) =>
    entriesOf([date({ id: "o:r1", topic, effect: "structural" })], words);
  const en = "Starting Point (activities to welcome all students). No classes held.";
  expect(welcome(en)).toMatchObject([
    { title: "Starting Point", detail: "Activities to welcome all students. No classes held." },
  ]);
  const fr = "Point de départ : activités pour accueillir les étudiants. Aucun cours n’a lieu.";
  expect(welcome(fr)).toMatchObject([{ title: "Point de départ" }]);
  expect(welcome("Période des cours").map((e) => e.title)).toEqual([words.begin, words.end]);
  expect(welcome("Teaching and course evaluation period")).toHaveLength(1);
});

test("dates are in order, and those without a day come last", () => {
  const open = { from: undefined, to: undefined };
  const entries = entriesOf(
    [
      date({ id: "a", ...open, text: "Consult your unit." }),
      date({ id: "b", ...open, text: "October 31 and November 7" }),
      date({ id: "c" }),
      date({ id: "d", from: "2027-01-22", text: "January 22 at 9 a.m." }),
    ],
    words,
  );
  expect(entries.map((e) => e.id)).toEqual(["d", "c", "b"]);
  expect(entries[0].detail).toBe("January 22 at 9 a.m.");
});

test("days are counted at the school", () => {
  expect(today(new Date("2027-01-11T03:00:00Z"))).toBe("2027-01-10");
  expect(daysUntil("2026-12-24", "2027-01-11")).toBe(18);
  const week = { id: "", title: "", detail: "", from: "2027-02-14", to: "2027-02-20" };
  expect(isOver(week, "2027-02-20")).toBe(false);
  expect(isOver(week, "2027-02-21")).toBe(true);
});

test("a term stays current through its exams", () => {
  const term = (year: number, to: string, exam: string) => ({
    id: null,
    season: "fall" as const,
    year,
    dates: [
      date({ topic: "Starting Point", effect: "structural", to: "2026-09-08" }),
      date({ topic: "Course dates", effect: "structural", to }),
      date({ from: exam, to: exam }),
    ],
  });
  const terms = [term(1, "2026-12-09", "2026-12-21"), term(2, "2027-04-14", "2027-04-20")];
  expect(currentTerm(terms, "2026-12-20")?.year).toBe(1);
  expect(currentTerm(terms, "2026-12-22")?.year).toBe(2);
});
