/**
 * "Fall 2025" → "2259", the number the class search has for the term: 2, the last two digits
 * of the year, and 1 for winter, 5 for spring and summer, or 9 for fall.
 */

const SEASON_CODE: Record<string, number> = {
  winter: 1,
  spring: 5,
  summer: 5,
  "spring/summer": 5,
  fall: 9,
  autumn: 9,
};

interface ParsedTermLabel {
  season: string;
  year: number;
  termId: string;
}

const LABEL_RE =
  /\b(spring\s*\/\s*summer|spring|summer|winter|fall|autumn)\b[^0-9]*((?:19|20)\d{2})/i;

export function parseTermLabel(label: string): ParsedTermLabel | null {
  const m = LABEL_RE.exec(label);
  if (!m) return null;
  const season = m[1].toLowerCase().replaceAll(/\s+/g, "");
  const year = Number(m[2]);
  const code = SEASON_CODE[season] ?? SEASON_CODE[season.replace("summer", "").replace("/", "")];
  if (code === undefined) return null;
  return { season, year, termId: termIdFor(year, code) };
}

export function labelToTermId(label: string): string | null {
  return parseTermLabel(label)?.termId ?? null;
}

function termIdFor(year: number, seasonCode: number): string {
  return String(2000 + (year % 100) * 10 + seasonCode);
}
