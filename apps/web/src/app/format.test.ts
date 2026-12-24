import { expect, it } from "vitest";
import { titleIn } from "./format.ts";

it.each([
  ["Projet de recherche / Honours Project", "Honours Project", "Projet de recherche"],
  ["Calculus I", "Calculus I", "Calculus I"],
  ["Examen / Exam / Examen / Exam", "Examen / Exam", "Examen / Exam"],
])("shows %s in the reader's language", (title, english, french) => {
  expect(titleIn("en", { title })).toBe(english);
  expect(titleIn("fr", { title })).toBe(french);
});
