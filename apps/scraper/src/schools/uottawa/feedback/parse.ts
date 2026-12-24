/**
 * Turns the downloaded survey pages into `feedback/feedback.<term>.json`. The title of a
 * report says who taught which sections, and the report itself has the answers.
 */

import path from "node:path";
import { exists, readJsonIfPresent, writeJson } from "../../../shared/json.ts";
import type { Options } from "../../../shared/options.ts";
import { dataPath } from "../../../shared/paths.ts";
import {
  cachedTermIds,
  chartPath,
  listIsComplete,
  readListMeta,
  readListPages,
  readReportHtml,
} from "./cache.ts";
import { parseListRows } from "./list.ts";
import { extractChartLabels, terminateOcr } from "./ocr.ts";
import { parseReport } from "./report.ts";
import type { ReportQuestionStats } from "./report.ts";
import { ordinalOptionLabels } from "./scales.ts";
import { parseReportTitle } from "./title.ts";

type OptionLabelMap = Record<string, string[]>;

interface FeedbackSection {
  section: string;
  /** "First Last" display order (matches grades.json). */
  professor: string;
  title: string;
  /** Per-question survey stats; present once the report HTML has been fetched. */
  questions?: ReportQuestionStats[];
}

interface FeedbackCourse {
  /** Course code, normalized to grades.json format, e.g. "ITI 1120". */
  code: string;
  sections: FeedbackSection[];
}

type FeedbackFile = FeedbackCourse[];

const outputFile = (termId: string) => dataPath("uottawa", "feedback", `feedback.${termId}.json`);

/**
 * The answers one can choose for each question, best first. They are the same in every
 * section, so they are kept once.
 */
const OPTIONS_FILE = dataPath("uottawa", "feedback", "feedback.options.json");

interface ParsedTerm {
  termLabel: string;
  sectionCount: number;
  output: FeedbackFile;
  optionLabels: OptionLabelMap;
}

/**
 * Record a scale question's ordinal option labels (best-first) into `sink`,
 * keyed by question text, the first time the question is seen. Older reports
 * carry the labels in their HTML option table; modern reports omit them (the
 * distribution lives only in the `ChartPic_*.png`), so those are recovered by
 * OCRing the chart. Only the labels are kept — they are a per-question property,
 * stored once in the committed sidecar rather than duplicated per section.
 */
async function harvestOptionLabels(
  termId: string,
  reportId: string,
  questions: ReportQuestionStats[],
  sink: OptionLabelMap,
): Promise<void> {
  for (const q of questions) {
    if (sink[q.question]) continue;

    let rawLabels: string[] | null = null;
    if (q.options.length > 0) {
      rawLabels = q.options.map((o) => o.label);
    } else if (q.chartUrl) {
      const image = await chartPath(termId, reportId, path.basename(q.chartUrl));
      if (image) rawLabels = await extractChartLabels(image);
    }
    if (!rawLabels) continue;

    const labels = ordinalOptionLabels(rawLabels);
    if (labels) sink[q.question] = labels;
  }
}

async function parseTerm(termId: string): Promise<ParsedTerm | null> {
  const pages = await readListPages(termId);
  if (pages.length === 0) return null;
  const meta = await readListMeta(termId);

  const byCourse = new Map<string, FeedbackSection[]>();
  let sectionCount = 0;
  let unparsedTitles = 0;

  const optionLabels: OptionLabelMap = {};

  for (const html of pages) {
    for (const row of parseListRows(html)) {
      const parsed = parseReportTitle(row.title);
      if (!parsed) {
        unparsedTitles += 1;
        continue;
      }

      // Survey stats live on the individual report page; embed them when that HTML
      // has been cached (the `fetch --stats` pass), otherwise leave `questions` off.
      let questions: ReportQuestionStats[] | undefined;
      if (row.reportId) {
        const reportHtml = await readReportHtml(termId, row.reportId);
        if (reportHtml) {
          const parsedReport = parseReport(reportHtml).questions;
          if (parsedReport.length > 0) {
            await harvestOptionLabels(termId, row.reportId, parsedReport, optionLabels);
            questions = parsedReport;
          }
        }
      }

      for (const course of parsed.courses) {
        const section: FeedbackSection = {
          section: course.section,
          professor: parsed.professor,
          title: course.title,
        };
        if (questions) section.questions = questions;

        const list = byCourse.get(course.code);
        if (list) list.push(section);
        else byCourse.set(course.code, [section]);
        sectionCount += 1;
      }
    }
  }

  if (unparsedTitles > 0) {
    console.warn(`  [${termId}] ${unparsedTitles} row title(s) could not be parsed.`);
  }

  const output: FeedbackFile = [...byCourse.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([code, sections]) => {
      sections.sort(
        (a, b) => a.section.localeCompare(b.section) || a.professor.localeCompare(b.professor),
      );
      return { code, sections };
    });

  return { termLabel: meta?.termLabel ?? termId, sectionCount, output, optionLabels };
}

export async function runParse(options: Pick<Options, "terms" | "force">): Promise<void> {
  const termIds = options.terms ?? (await cachedTermIds());

  if (termIds.length === 0) {
    console.warn("No cached terms to parse. Run the fetch stage first.");
    return;
  }
  console.log(`Parsing ${termIds.length} cached term(s)...`);

  // Merge newly-discovered labels into the committed sidecar so incremental
  // single-term parses accumulate rather than clobber other terms' questions.
  const optionLabels = (await readJsonIfPresent<OptionLabelMap>(OPTIONS_FILE)) ?? {};
  let labelsChanged = false;

  try {
    for (const termId of termIds) {
      if (!options.force && (await exists(outputFile(termId)))) {
        console.log(`  [${termId}] feedback.${termId}.json already exists, skipping.`);
        continue;
      }
      // Never emit a dataset from a partially-fetched term: its list cache is missing
      // pages, so the output would silently drop reports. Only the fetch stage marks a
      // term complete once its row count matches the portal's reported total.
      if (!options.force && !(await listIsComplete(termId))) {
        console.warn(`  [${termId}] list cache is incomplete; skipping (re-run fetch).`);
        continue;
      }
      const parsedTerm = await parseTerm(termId);
      if (!parsedTerm) {
        console.warn(`  [${termId}] no cached list pages found, skipping.`);
        continue;
      }
      await writeJson(outputFile(termId), parsedTerm.output);
      for (const [question, labels] of Object.entries(parsedTerm.optionLabels)) {
        if (!optionLabels[question]) {
          optionLabels[question] = labels;
          labelsChanged = true;
        }
      }
      console.log(
        `  [${termId}] ${parsedTerm.termLabel}: wrote ${String(parsedTerm.output.length)} course(s) / ` +
          `${String(parsedTerm.sectionCount)} section(s) `,
      );
    }
  } finally {
    await terminateOcr();
  }

  if (labelsChanged) {
    const sorted = Object.entries(optionLabels).sort(([a], [b]) => (a < b ? -1 : 1));
    await writeJson(OPTIONS_FILE, Object.fromEntries(sorted));
  }
}
