import type { Centi } from "@uoplan/data/schema";
import { defineText } from "../../app/text.ts";

const text = defineText({
  en: {
    same: (a: string, b: string) => `${a} and ${b} have similar grades`,
    little: (high: string, low: string) => `${high} grades run a little higher than ${low}`,
    more: (high: string, low: string) => `${high} grades run higher than ${low}`,
  },
  fr: {
    same: (a, b) => `${a} et ${b} : notes semblables`,
    little: (high, low) => `${high} : notes un peu plus élevées que ${low}`,
    more: (high, low) => `${high} : notes plus élevées que ${low}`,
  },
});

export const headlineText = text;

interface Graded {
  name: string;
  average: Centi;
}

/** Says in a sentence how two averages compare. Nothing when one is unknown, or for more than two. */
export function headline(t: (typeof text)["en"], items: readonly Graded[]): string | undefined {
  if (items.length !== 2 || items.some(({ average }) => average === 0)) return undefined;
  const [high, low] = items.toSorted((a, b) => b.average - a.average);
  const gap = high.average - low.average;
  // A step between letters is 100.
  if (gap < 20) return t.same(items[0].name, items[1].name);
  return gap < 100 ? t.little(high.name, low.name) : t.more(high.name, low.name);
}
