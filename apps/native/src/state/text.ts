/**
 * Words in both languages. Every screen keeps its own beside it:
 *
 *     const text = defineText({ en: { save: "Save" }, fr: { save: "Enregistrer" } });
 *     const t = useText(text);
 *
 * The compiler makes sure that French has everything English has.
 */

import { getLocales } from "expo-localization";
import { create } from "zustand";
import { storage } from "./files";

export type Language = "en" | "fr";

const KEY = "uoplan.lang";

function preferred(): Language {
  const languages = [storage.getItem(KEY), ...getLocales().map((l) => l.languageCode)];
  return languages.find((l) => l === "en" || l === "fr") === "fr" ? "fr" : "en";
}

export const useLanguage = create<Language>(preferred);

export function setLanguage(language: Language): void {
  storage.setItem(KEY, language);
  useLanguage.setState(language, true);
}

export interface Text<T> {
  en: T;
  fr: T;
}

export const defineText = <T>(text: { en: T; fr: NoInfer<T> }): Text<T> => text;

export const useText = <T>(text: Text<T>): T => text[useLanguage()];

/** For code outside components, which does not follow a change of language. */
export const textNow = <T>(text: Text<T>): T => text[useLanguage.getState()];

/** "one" in English for 1; in French for 0 and 1. */
export const plural = (language: Language, n: number, one: string, many: string): string =>
  n === 1 || (language === "fr" && n === 0) ? one : many;
