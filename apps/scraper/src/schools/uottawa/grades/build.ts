/**
 * Makes `grades.json` from the registrar's Excel files. Those have no names, which come from
 * the course surveys, spelled as on RateMyProfessors where the professor is there.
 */

import { exists, writeJson } from "../../../shared/json.ts";
import { dataPath } from "../../../shared/paths.ts";
import { readCatalogueCodes } from "./catalogue.ts";
import { readGradeRows } from "./csv.ts";
import type { GradeRow } from "./csv.ts";
import { orderDistribution } from "./distribution.ts";
import type { Distribution } from "./distribution.ts";
import { buildFeedbackProfIndex, feedbackKey } from "./feedbackProfs.ts";
import { buildProfessorResolver } from "./rmp.ts";
import type { ProfessorResolver } from "./rmp.ts";
import { convertXlsxToCsv } from "./xlsxToCsv.ts";

interface SectionGrades {
  name?: string;
  legacyId?: number;
  termId: number;
  section: string;
  distribution: Distribution;
}

interface CourseGrades {
  code: string;
  sections: SectionGrades[];
}

interface BuildStats {
  codes: number;
  codesWithProfessors: number;
  sectionEntries: number;
  rowsWithoutFeedbackMatch: number;
  professorsWithoutLegacyId: number;
}

interface BuildResult {
  output: CourseGrades[];
  stats: BuildStats;
}

function compareSections(a: SectionGrades, b: SectionGrades): number {
  return (
    (a.name ?? "").localeCompare(b.name ?? "") ||
    a.termId - b.termId ||
    a.section.localeCompare(b.section)
  );
}

/**
 * Pure assembly step (no I/O) so it can be unit-tested with in-memory fixtures.
 */
export function assembleGrades(
  rows: GradeRow[],
  feedbackIndex: Map<string, string[]>,
  resolveProfessor: ProfessorResolver,
  catalogueCodes: Iterable<string>,
): BuildResult {
  const byCode = new Map<string, SectionGrades[]>();
  const codes = new Set<string>(catalogueCodes);

  let rowsWithoutFeedbackMatch = 0;
  let professorsWithoutLegacyId = 0;

  for (const row of rows) {
    codes.add(row.code);
    const names = feedbackIndex.get(feedbackKey(row.termId, row.code, row.section));
    const distribution = orderDistribution(row.distribution);
    const list = byCode.get(row.code) ?? [];
    if (!names || names.length === 0) {
      rowsWithoutFeedbackMatch++;
      list.push({
        termId: row.termId,
        section: row.section,
        distribution,
      });
      byCode.set(row.code, list);
      continue;
    }

    // Dedupe by resolved name within a section so multiple feedback names that
    // resolve to the same professor don't produce duplicate entries.
    const seen = new Set<string>();
    for (const feedbackName of names) {
      const { name, legacyId } = resolveProfessor(feedbackName);
      if (seen.has(name)) continue;
      seen.add(name);
      if (legacyId === undefined) professorsWithoutLegacyId++;
      list.push({
        name,
        ...(legacyId !== undefined ? { legacyId } : {}),
        termId: row.termId,
        section: row.section,
        distribution,
      });
    }
    byCode.set(row.code, list);
  }

  const output: CourseGrades[] = [...codes]
    .sort((a, b) => a.localeCompare(b))
    .map((code) => {
      const sections = (byCode.get(code) ?? []).sort(compareSections);
      return { code, sections };
    });

  let sectionEntries = 0;
  let codesWithProfessors = 0;
  for (const course of output) {
    if (course.sections.length > 0) {
      codesWithProfessors++;
      sectionEntries += course.sections.length;
    }
  }

  return {
    output,
    stats: {
      codes: output.length,
      codesWithProfessors,
      sectionEntries,
      rowsWithoutFeedbackMatch,
      professorsWithoutLegacyId,
    },
  };
}

export async function buildGrades(): Promise<void> {
  const raw = dataPath("uottawa", "raw");
  const xlsx = dataPath("uottawa", "raw", "xlsx");
  if (await exists(xlsx)) {
    const { files, terms } = await convertXlsxToCsv(xlsx, raw);
    console.log(`Converted ${files} Excel files to CSV files of ${terms} terms`);
  }

  const rows = await readGradeRows(raw);
  const [feedbackIndex, resolveProfessor, catalogueCodes] = await Promise.all([
    buildFeedbackProfIndex(rows.map((row) => row.termId)),
    buildProfessorResolver(),
    readCatalogueCodes(),
  ]);
  const { output, stats } = assembleGrades(rows, feedbackIndex, resolveProfessor, catalogueCodes);
  await writeJson(dataPath("uottawa", "grades.json"), output);
  console.log(
    `grades.json: ${stats.sectionEntries} entries for ${stats.codesWithProfessors} of ` +
      `${stats.codes} courses, ${stats.rowsWithoutFeedbackMatch} without a professor, ` +
      `${stats.professorsWithoutLegacyId} not on RateMyProfessors`,
  );
}
