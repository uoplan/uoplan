import { describe, expect, it } from "vitest";
import { formatName, fullestName, matchKey } from "./names.ts";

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
