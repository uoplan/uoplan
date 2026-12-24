/**
 * The survey pages as they were downloaded, so that parsing them again, or going on after an
 * error, downloads nothing twice. In `.cache/feedback`:
 *
 *   landing.html                         the list of terms, as of the last sign-in
 *   raw/<term>/list/_meta.json           whether the list is complete
 *   raw/<term>/list/page-0001.html
 *   raw/<term>/reports/<id>/report.html
 *   raw/<term>/reports/<id>/charts/*.png
 */

import fs from "node:fs/promises";
import path from "node:path";
import { exists, readJsonIfPresent, writeJson } from "../../../shared/json.ts";
import { CACHE_DIR } from "../../../shared/paths.ts";

export const FEEDBACK_CACHE_DIR = path.join(CACHE_DIR, "feedback");
export const LANDING_FILE = path.join(FEEDBACK_CACHE_DIR, "landing.html");
const RAW_DIR = path.join(FEEDBACK_CACHE_DIR, "raw");

interface ListMeta {
  termId: string;
  termLabel: string;
  termUrl: string;
  totalReports: number | null;
  pages: number;
  complete: boolean;
}

function rawTermDir(termId: string): string {
  return path.join(RAW_DIR, termId);
}

function listDir(termId: string): string {
  return path.join(rawTermDir(termId), "list");
}

function listMetaPath(termId: string): string {
  return path.join(listDir(termId), "_meta.json");
}

function listPagePath(termId: string, pageIndex: number): string {
  return path.join(listDir(termId), `page-${String(pageIndex).padStart(4, "0")}.html`);
}

function reportDir(termId: string, reportId: string): string {
  return path.join(rawTermDir(termId), "reports", reportId);
}

function reportHtmlPath(termId: string, reportId: string): string {
  return path.join(reportDir(termId, reportId), "report.html");
}

export async function readListMeta(termId: string): Promise<ListMeta | undefined> {
  return readJsonIfPresent<ListMeta>(listMetaPath(termId));
}

export async function writeListMeta(meta: ListMeta): Promise<void> {
  await writeJson(listMetaPath(meta.termId), meta);
}

export async function listIsComplete(termId: string): Promise<boolean> {
  return (await readListMeta(termId))?.complete === true;
}

export async function reportIsCached(termId: string, reportId: string): Promise<boolean> {
  return exists(reportHtmlPath(termId, reportId));
}

export async function readListPages(termId: string): Promise<string[]> {
  const dir = listDir(termId);
  let entries: string[];
  try {
    entries = await fs.readdir(dir);
  } catch {
    return [];
  }
  const pages = entries.filter((f) => /^page-\d+\.html$/.test(f)).sort();
  return Promise.all(pages.map((f) => fs.readFile(path.join(dir, f), "utf-8")));
}

export async function writeListPage(
  termId: string,
  pageIndex: number,
  html: string,
): Promise<void> {
  const p = listPagePath(termId, pageIndex);
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, html, "utf-8");
}

export async function clearListCache(termId: string): Promise<void> {
  await fs.rm(listDir(termId), { recursive: true, force: true });
}

export async function writeReportHtml(
  termId: string,
  reportId: string,
  html: string,
): Promise<void> {
  const p = reportHtmlPath(termId, reportId);
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, html, "utf-8");
}

export async function readReportHtml(termId: string, reportId: string): Promise<string | null> {
  try {
    return await fs.readFile(reportHtmlPath(termId, reportId), "utf-8");
  } catch {
    return null;
  }
}

export async function writeChart(
  termId: string,
  reportId: string,
  fileName: string,
  data: Buffer,
): Promise<void> {
  const dir = path.join(reportDir(termId, reportId), "charts");
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, fileName), data);
}

/**
 * Absolute path of a cached chart image, or `null` when it was never fetched.
 * `fileName` is the basename of the report's `chartUrl`.
 */
export async function chartPath(
  termId: string,
  reportId: string,
  fileName: string,
): Promise<string | null> {
  const p = path.join(reportDir(termId, reportId), "charts", fileName);
  return (await exists(p)) ? p : null;
}

export async function cachedTermIds(): Promise<string[]> {
  try {
    const entries = await fs.readdir(RAW_DIR, { withFileTypes: true });
    return entries
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .sort();
  } catch {
    return [];
  }
}
