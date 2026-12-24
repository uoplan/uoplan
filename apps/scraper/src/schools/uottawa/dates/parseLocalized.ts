// Merges the French-localized term structure onto the canonical (English) term,
// asserting the two locales share the exact same section/group/row shape.

import type { ImportantDateItem, ImportantDateTerm } from "../../../shared/types.ts";
import type { CanonicalTerm, LocalizedPage, LocalizedTerm } from "./parseTypes.ts";
import { structuralDriftError } from "./parseText.ts";

const FRENCH_MONTHS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

/** The first day in a French text, as "10-25" for "25 au 29 octobre". */
function frenchDay(text: string): string | undefined {
  const match = /(\d{1,2})(?:er)?(?: au \d{1,2}(?:er)?)? (\p{L}+)/u.exec(
    text.replaceAll(/\s+/g, " ").toLowerCase(),
  );
  const month = FRENCH_MONTHS.indexOf(match?.[2] ?? "") + 1;
  if (!match || month === 0) return undefined;
  return `${String(month).padStart(2, "0")}-${match[1].padStart(2, "0")}`;
}

/** The French rows are now and then in another order. Those go where their date is. */
export function inOrderOf<Row extends { dateText: string }>(
  items: readonly Pick<ImportantDateItem, "interval">[],
  rows: readonly Row[],
): Row[] {
  const dayOf = (i: number) => items[i]?.interval?.startDate.slice(5);
  const fits = (row: Row, i: number) => {
    const day = frenchDay(row.dateText);
    return !day || !dayOf(i) || day === dayOf(i);
  };
  const ordered = [...rows];
  for (let i = 0; i < ordered.length; i++) {
    if (fits(ordered[i], i)) continue;
    const j = ordered.findIndex(
      (row, at) => at > i && !fits(row, at) && frenchDay(row.dateText) === dayOf(i),
    );
    if (j > i) [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
  }
  return ordered;
}

export function buildLocalizedTerm(input: {
  canonicalTerm: CanonicalTerm;
  localizedTerm: LocalizedTerm;
  localizedPage: LocalizedPage;
}): ImportantDateTerm {
  const sections = input.canonicalTerm.sections.map((canonicalSection, sectionIndex) => {
    const localizedSection = input.localizedTerm.sections[sectionIndex];
    if (!localizedSection) {
      throw structuralDriftError({
        sourceUrl: input.localizedPage.sourceUrl,
        sourceId: input.canonicalTerm.sourceId,
        category: canonicalSection.category,
        message: `missing localized section at index ${sectionIndex}`,
      });
    }

    const groups = canonicalSection.groups.map((canonicalGroup, groupIndex) => {
      const localizedGroup = localizedSection.groups[groupIndex];
      if (!localizedGroup) {
        throw structuralDriftError({
          sourceUrl: input.localizedPage.sourceUrl,
          sourceId: input.canonicalTerm.sourceId,
          category: canonicalSection.category,
          group: groupIndex,
          message: `missing localized group at index ${groupIndex}`,
        });
      }

      const rows = inOrderOf(canonicalGroup.items, localizedGroup.rows);
      const items = canonicalGroup.items.map((canonicalItem, rowIndex) => {
        const localizedRow = rows[rowIndex];
        if (!localizedRow) {
          if (input.canonicalTerm.sourcePublished === "false") {
            return {
              ...canonicalItem,
              topic: canonicalItem.topic,
              dateText: canonicalItem.dateText,
              usedEnglishFallback: true,
            };
          }
          throw structuralDriftError({
            sourceUrl: input.localizedPage.sourceUrl,
            sourceId: input.canonicalTerm.sourceId,
            category: canonicalSection.category,
            group: groupIndex,
            row: rowIndex,
            message: `missing localized row at index ${rowIndex}`,
          });
        }

        return {
          ...canonicalItem,
          topic: localizedRow.topic,
          dateText: localizedRow.dateText,
        };
      });

      if (localizedGroup.rows.length > canonicalGroup.items.length) {
        throw structuralDriftError({
          sourceUrl: input.localizedPage.sourceUrl,
          sourceId: input.canonicalTerm.sourceId,
          category: canonicalSection.category,
          group: groupIndex,
          row: canonicalGroup.items.length,
          message: "unexpected extra localized rows",
        });
      }

      return {
        id: canonicalGroup.id,
        ...((localizedGroup.label ?? canonicalGroup.label)
          ? { label: localizedGroup.label ?? canonicalGroup.label }
          : {}),
        ...(canonicalGroup.sessionCode ? { sessionCode: canonicalGroup.sessionCode } : {}),
        items,
      };
    });

    if (localizedSection.groups.length > canonicalSection.groups.length) {
      throw structuralDriftError({
        sourceUrl: input.localizedPage.sourceUrl,
        sourceId: input.canonicalTerm.sourceId,
        category: canonicalSection.category,
        group: canonicalSection.groups.length,
        message: "unexpected extra localized groups",
      });
    }

    return {
      id: canonicalSection.id,
      label: localizedSection.label,
      category: canonicalSection.category,
      groups,
    };
  });

  if (input.localizedTerm.sections.length > input.canonicalTerm.sections.length) {
    throw structuralDriftError({
      sourceUrl: input.localizedPage.sourceUrl,
      sourceId: input.canonicalTerm.sourceId,
      category: "other",
      message: "unexpected extra localized sections",
    });
  }

  return {
    sourceId: input.canonicalTerm.sourceId,
    termId: input.canonicalTerm.termId,
    label: input.localizedTerm.label,
    season: input.canonicalTerm.season,
    year: input.canonicalTerm.year,
    sourcePublished: input.canonicalTerm.sourcePublished,
    termInterval: input.canonicalTerm.termInterval,
    courseInterval: input.canonicalTerm.courseInterval,
    sections,
    sessions: input.canonicalTerm.sessions,
  };
}
