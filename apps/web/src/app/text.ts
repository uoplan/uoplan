/**
 * Words in both languages. Every page keeps its own beside it:
 *
 *     const text = defineText({
 *       en: { save: "Save", courses: (n: number) => `${n} courses` },
 *       fr: { save: "Enregistrer", courses: (n) => `${n} cours` },
 *     });
 *     const t = useText(text);
 *
 * The compiler makes sure that French has everything English has.
 */

import { create } from "zustand";
import { read, write } from "./storage.ts";

export type Language = "en" | "fr";

const KEY = "uoplan.lang";

function preferred(): Language {
  const languages = [read(KEY), ...navigator.languages];
  const known = languages.find((l) => l?.startsWith("fr") || l?.startsWith("en"));
  return known?.startsWith("fr") ? "fr" : "en";
}

export const useLanguage = create<Language>(preferred);

export function setLanguage(language: Language): void {
  write(KEY, language);
  useLanguage.setState(language, true);
}

useLanguage.subscribe((language) => {
  document.documentElement.lang = language;
});
document.documentElement.lang = useLanguage.getState();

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
