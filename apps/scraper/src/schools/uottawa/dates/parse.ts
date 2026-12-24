/**
 * Joins the English and French pages with the important dates. `parseExtract.ts` reads a page,
 * `parseCanonical.ts` works out the dates and `parseSessions.ts` the sessions within a term,
 * and `parseLocalized.ts` puts the French words with the English dates.
 */

import type { ImportantDatesData, ImportantDateTerm } from "../../../shared/types.ts";
import type {
  LocalizedPage,
  ParseImportantDatesPagesInput,
  SourceLocale,
  TermPageInput,
} from "./parseTypes.ts";
import { extractLocalizedTermPage } from "./parseExtract.ts";
import {
  buildCanonicalTerm,
  compareTermsChronologically,
  validateUniqueCanonicalIds,
} from "./parseCanonical.ts";
import { buildLocalizedTerm } from "./parseLocalized.ts";

function buildLocalizedPage(
  locale: SourceLocale,
  sourceUrl: string,
  pages: TermPageInput[],
): LocalizedPage {
  if (pages.length === 0) {
    throw new Error(`No important-dates term pages found at ${sourceUrl}`);
  }
  const extracted = pages.map((page) =>
    extractLocalizedTermPage({
      html: page.html,
      locale,
      sourceUrl: page.sourceUrl,
      sourceId: page.sourceId,
    }),
  );
  const reviewedText = extracted.find((e) => e.reviewedText)?.reviewedText;
  return {
    locale,
    sourceUrl,
    ...(reviewedText ? { reviewedText } : {}),
    terms: extracted.map((e) => e.term),
  };
}

export function parseImportantDatesPages(input: ParseImportantDatesPagesInput): {
  en: ImportantDatesData;
  fr: ImportantDatesData;
} {
  const englishPage = buildLocalizedPage("en", input.enSourceUrl, input.enPages);
  const frenchPage = buildLocalizedPage("fr", input.frSourceUrl, input.frPages);

  const canonicalTerms = englishPage.terms
    .map((term) => buildCanonicalTerm(term, englishPage.sourceUrl))
    .sort(compareTermsChronologically);

  validateUniqueCanonicalIds(canonicalTerms, englishPage.sourceUrl);

  const frenchTermsBySourceId = new Map(frenchPage.terms.map((term) => [term.sourceId, term]));
  const matchedFrenchIds = new Set<string>();

  const englishTerms: ImportantDateTerm[] = [];
  const frenchTerms: ImportantDateTerm[] = [];

  for (const canonicalTerm of canonicalTerms) {
    const localizedFrenchTerm = frenchTermsBySourceId.get(canonicalTerm.sourceId);
    if (!localizedFrenchTerm) {
      throw new Error(
        `Missing French term for sourceId=${canonicalTerm.sourceId} at ${frenchPage.sourceUrl}`,
      );
    }
    matchedFrenchIds.add(canonicalTerm.sourceId);

    englishTerms.push({
      sourceId: canonicalTerm.sourceId,
      termId: canonicalTerm.termId,
      label: canonicalTerm.label,
      season: canonicalTerm.season,
      year: canonicalTerm.year,
      sourcePublished: canonicalTerm.sourcePublished,
      termInterval: canonicalTerm.termInterval,
      courseInterval: canonicalTerm.courseInterval,
      sections: canonicalTerm.sections,
      sessions: canonicalTerm.sessions,
    });

    frenchTerms.push(
      buildLocalizedTerm({
        canonicalTerm,
        localizedTerm: localizedFrenchTerm,
        localizedPage: frenchPage,
      }),
    );
  }

  for (const frenchTerm of frenchPage.terms) {
    if (!matchedFrenchIds.has(frenchTerm.sourceId)) {
      throw new Error(
        `Unexpected French term without English match for sourceId=${frenchTerm.sourceId} at ${frenchPage.sourceUrl}`,
      );
    }
  }

  return {
    en: {
      locale: "en",
      sourceUrl: englishPage.sourceUrl,
      ...(englishPage.reviewedText ? { reviewedText: englishPage.reviewedText } : {}),
      terms: englishTerms,
    },
    fr: {
      locale: "fr-CA",
      sourceUrl: frenchPage.sourceUrl,
      ...(frenchPage.reviewedText ? { reviewedText: frenchPage.reviewedText } : {}),
      terms: frenchTerms,
    },
  };
}
