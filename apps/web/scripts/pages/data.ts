/** Reads the packed data files of a school. */

import { readFileSync } from "node:fs";
import { INDEX_FILES } from "../../../../packages/data/src/generated.ts";
import type { IndexFile } from "@uoplan/data/schema";
import type { School } from "@uoplan/data/school";

const FOLDER = new URL("../../public/data/", import.meta.url);

export interface SchoolFiles {
  school: School;
  index: IndexFile;
  /** A file's path under `/data/`. */
  path: (file: string) => string;
  /** Reads a file, which is kept for the next time. */
  read: <T>(file: string) => T;
}

export function filesOf(school: School): SchoolFiles {
  const seen = new Map<string, unknown>();
  const path = (file: string) => `${school.id}/${file}`;
  const read = <T>(file: string): T => {
    if (!seen.has(file)) {
      seen.set(file, JSON.parse(readFileSync(new URL(path(file), FOLDER), "utf8")));
    }
    return seen.get(file) as T;
  };
  const index = INDEX_FILES[school.id];
  if (!index) throw new Error(`No data for ${school.id}`);
  return { school, index: read(index), path, read };
}
