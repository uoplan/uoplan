import { describe, expect, it } from "vitest";
import {
  formatName,
  fullestName,
  lastNameLast,
  matchKey,
  readAccents,
  repairName,
} from "./names.ts";

describe("matchKey", () => {
  it.each([
    ["Geneviève Tellier", "genevieve|tellier"],
    ["Andrea Siebra Vinet", "andrea|vinet"],
    ["Alain Saint-Amant", "alain|stamant"],
    ["Alain St-Amant", "alain|stamant"],
    ["Carlos Gomes Da Silva", "carlos|silva"],
    ["O'Brien, Renée", "o|renee"],
    ["Cher", "cher"],
    ["   ", ""],
  ])("%j → %j", (name, key) => {
    expect(matchKey(name)).toBe(key);
  });
});

describe("fullestName", () => {
  it.each([
    [["Andréa Vinet", "Andrea Siebra Vinet"], "Andrea Siebra Vinet"],
    [["Genevieve Tellier", "Geneviève Tellier"], "Geneviève Tellier"],
    [["Rosalinde Klempan,", ".Rosalinde Klempan"], "Rosalinde Klempan"],
    [["Bob Lee", "Ann Lee"], "Ann Lee"],
    [[], ""],
  ])("%j → %j", (names, name) => {
    expect(fullestName(names)).toBe(name);
  });
});

describe("formatName", () => {
  it.each([
    ["DINGKE TANG", "Dingke Tang"],
    ["britton williams", "Britton Williams"],
    ["K.C. Geoffrey NG", "K.C. Geoffrey Ng"],
    ["David Mcdonald", "David McDonald"],
    ["Hind Moutai x", "Hind Moutai"],
    ["Marie-Ãˆve Sylvestre", "Marie-Ève Sylvestre"],
    ["Pierre Lã©vy", "Pierre Lévy"],
    ["Adolfo de Bold", "Adolfo de Bold"],
    ["Professor Ada Lovelace", "Ada Lovelace"],
    ["Rachel Kozlowski Kozlowski", "Rachel Kozlowski"],
    ["Yoko Azuma (p) Yoko Azuma (p)", "Yoko Azuma"],
    ["Ann MacDonald-O'Brien", "Ann MacDonald-O'Brien"],
  ])("%j → %j", (raw, name) => {
    expect(formatName(raw)).toBe(name);
  });
});

describe("readAccents", () => {
  const known = new Set(["Geneviève", "Hébert", "João", "Paul", "Paulé", "Paulê"]);
  it.each([
    ["Geneviãve Rioux", "Geneviève Rioux"],
    ["Richard L. Hãbert", "Richard L. Hébert"],
    ["João Silva", "João Silva"],
    ["Unknown Pagã", "Unknown Pagã"],
    ["Paulã Roy", "Paulã Roy"],
  ])("%j → %j", (raw, name) => {
    expect(readAccents(raw, known)).toBe(name);
  });
});

describe("repairName", () => {
  it.each([
    ["Dina Idriss- Wheeler", "Dina Idriss-Wheeler"],
    ["Marc St - Pierre", "Marc St-Pierre"],
    ["Andrew Andrew Darnel", "Andrew Darnel"],
    ["Karim Karim", "Karim Karim"],
    ["Seyed Mohammad Seyed Alavi", "Seyed Mohammad Seyed Alavi"],
    ["Claude Quevillon Lacasse Quevillon-Lacasse", "Claude Quevillon-Lacasse"],
  ])("%j → %j", (raw, name) => {
    expect(repairName(raw)).toBe(name);
  });
});

it("puts a last name before a comma last", () => {
  expect(lastNameLast("Jones, Cait")).toBe("Cait Jones");
  expect(lastNameLast(", Martin Thibodeau")).toBe(", Martin Thibodeau");
});
