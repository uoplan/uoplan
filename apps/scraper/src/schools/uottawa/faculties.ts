import { slugify } from "@uoplan/data/words";
import { normalizeWhitespace } from "../../shared/text.ts";

const OFFERED_BY = {
  en: /offered by\s+(?:the\s+)?(.+)$/i,
  fr: /offerts? par\s+(?:l['’]\s*|(?:la|le|les)\s+)?(.+)$/i,
};

/**
 * The faculty in the heading of a subject's page: "Courses in computer science (CSI) are
 * offered by the Faculty of Engineering" → "Faculty of Engineering".
 */
export function facultyFromHeading(heading: string, locale: "en" | "fr"): string | null {
  const name = normalizeWhitespace(heading).match(OFFERED_BY[locale])?.[1];
  return name?.replace(/\.+$/, "").trim() || null;
}

/** "Faculty of Science" and "Science" → "science". Always from the English name. */
export function facultyId(name: string): string | null {
  const id = slugify(name.replace(/^the\s+/i, "").replace(/^(?:faculty|school)\s+of\s+/i, ""));
  // One page says "Faculty of Sciences".
  return id === "sciences" ? "science" : id || null;
}
