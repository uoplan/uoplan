import fs from "node:fs/promises";
import path from "node:path";
import { CACHE_DIR } from "./paths.ts";

/** Only read kept pages; never ask the site. */
export const useCache = process.argv.includes("--use-cache");
const writeCache = process.argv.includes("--write-cache");

/** Where a page is kept: `pageFile("catalogue", "example.com/en/")`. */
export function pageFile(folder: string, name: string): string {
  return path.join(CACHE_DIR, folder, `${name}.html`);
}

export async function keepPage(file: string, html: string): Promise<void> {
  if (!writeCache) return;
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, html);
}
