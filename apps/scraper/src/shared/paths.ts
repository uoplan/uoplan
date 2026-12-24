import path from "node:path";
import type { SchoolId } from "@uoplan/data/school";

const SCRAPER = path.resolve(import.meta.dirname, "../..");

/** The scraped JSON, a folder per school. It is kept on the `data` branch. */
export const DATA_ROOT = path.resolve(process.env.DATA_DIR || path.join(SCRAPER, "data"));

/** Downloaded pages that are kept to work on a parser without asking the site again. */
export const CACHE_DIR = path.join(SCRAPER, ".cache");

/** `dataPath("carleton", "terms.json")` */
export function dataPath(school: SchoolId, ...parts: string[]): string {
  return path.join(DATA_ROOT, school, ...parts);
}
