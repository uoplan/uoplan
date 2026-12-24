/** Small steps that the other files for prerequisites share. */

const HIDDEN = "\u2060";

/** Makes the commas and "or" of a phrase invisible to everything that splits a sentence. */
export function hideJoints(phrase: string): string {
  return phrase
    .replaceAll(",", "\u201a")
    .replaceAll(/\b(?:or|ou|and|et)\b/gi, (word) => word[0] + HIDDEN + word.slice(1));
}

export function showJoints(text: string): string {
  return text.replaceAll("\u201a", ",").replaceAll(HIDDEN, "");
}

export function parseCreditRequirement(text: string): number | undefined {
  // Match both English (credit/credits) and French (crédit/crédits/unit/unités)
  const match = text.match(/\b(\d{1,3}(?:\.\d+)?)\b[^0-9]*?(?:units?|cr[ée]dits?|unit[ée]s?)\b/i);
  if (!match) return undefined;
  const value = parseFloat(match[1]);
  return Number.isNaN(value) ? undefined : value;
}

export function extractDisciplines(text: string): string[] {
  const disciplineRegex = /\(([A-Z]{3,4})\)/g;
  const disciplines: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = disciplineRegex.exec(text)) !== null) disciplines.push(match[1]);
  return Array.from(new Set(disciplines));
}

/**
 * Disciplines a credit pool is restricted to. Besides "(SOC)" this reads the bare forms of the
 * catalogue: "18 units in SOC", "24 SOC units", "9 units of lecture courses in BCH".
 * Only meaningful for text that states a number of units.
 */
export function creditDisciplines(text: string): string[] {
  const code = String.raw`[A-Z]{3,4}(?:(?:\/| (?:or|ou) )[A-Z]{3,4}\b(?!\s*\d))*`;
  const patterns = [
    String.raw`\((${code})\)`,
    String.raw`\b(?:units?|cr[ée]dits?|unit[ée]s?)(?:\s+[a-zé]+){0,4}\s+(${code})\b(?!\s*\d)`,
    String.raw`\d\s+(?:course\s+)?(${code})\s+(?:course\s+)?(?:units|cr[ée]dits)\b`,
  ];
  const found = patterns.flatMap((source) =>
    Array.from(showJoints(text).matchAll(new RegExp(source, "g")), (m) =>
      m[1].split(/\/| (?:or|ou) /),
    ).flat(),
  );
  return Array.from(new Set(found)).filter(
    (d) => !["GPA", "MPC", "CGPA", "RAEA", "DCAE"].includes(d),
  );
}

export function splitTopLevel(text: string, separators: RegExp): string[] {
  const parts: string[] = [];
  let current = "";
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "(") depth++;
    if (ch === ")") depth = Math.max(0, depth - 1);

    if (depth === 0) {
      const rest = text.slice(i);
      const m = rest.match(separators);
      if (m && m.index === 0) {
        if (current.trim()) parts.push(current.trim());
        current = "";
        i += m[0].length - 1;
        continue;
      }
    }

    current += ch;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

/** Remove one outer `(...)` layer when the whole string is a single balanced group. */
export function stripOuterParensOnce(inner: string): string | undefined {
  if (!inner.startsWith("(") || !inner.endsWith(")")) return undefined;
  let depth2 = 0;
  let wrapsAll = true;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (ch === "(") {
      depth2++;
    } else if (ch === ")") {
      depth2--;
      if (depth2 === 0 && i < inner.length - 1) {
        wrapsAll = false;
        break;
      }
    }
    if (depth2 < 0) {
      wrapsAll = false;
      break;
    }
  }
  if (wrapsAll && depth2 === 0) {
    return inner.slice(1, -1).trim();
  }
  return undefined;
}
