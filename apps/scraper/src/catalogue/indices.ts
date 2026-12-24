/**
 * `indices.json`: every course, program and subject ever seen, in the order they were
 * first seen. New ones are added at the end, so a position never changes its meaning.
 */

import fs from "node:fs/promises";
import type { SchoolId } from "@uoplan/data/school";
import { readJson, readJsonIfPresent, writeJson } from "../shared/json.ts";
import { dataPath } from "../shared/paths.ts";
import { CatalogueSchema } from "./schema.ts";

interface Indices {
  courses?: string[];
  programs?: string[];
  disciplines?: string[];
}

/** Years with a catalogue file, oldest first. */
export async function catalogueYears(school: SchoolId): Promise<number[]> {
  const names = await fs.readdir(dataPath(school, "catalogue"));
  return names
    .flatMap((name) => /^catalogue\.(\d{4})\.json$/.exec(name)?.[1] ?? [])
    .map(Number)
    .sort((a, b) => a - b);
}

/** Adds what the catalogue files have and works out the subjects again from the courses. */
export async function updateIndices(school: SchoolId): Promise<void> {
  const file = dataPath(school, "indices.json");
  const known = await readJsonIfPresent<Indices>(file);
  const courses = new Set(known?.courses);
  const programs = new Set(known?.programs);
  for (const year of await catalogueYears(school)) {
    const catalogue = CatalogueSchema.parse(
      await readJson(dataPath(school, "catalogue", `catalogue.${year}.json`)),
    );
    for (const { code } of catalogue.courses) courses.add(code);
    for (const { slug } of catalogue.programs) programs.add(slug);
  }
  const disciplines = new Set(
    [...courses].flatMap((code) => /^([A-Za-z]+) /.exec(code)?.[1] ?? []),
  );
  await writeJson(
    file,
    { courses: [...courses], programs: [...programs], disciplines: [...disciplines] },
    "",
  );
  console.log(
    `indices.json: ${courses.size} courses, ${programs.size} programs, ${disciplines.size} subjects`,
  );
}

/** Adds subjects from the school's own list, which can have some without courses. */
export async function addSubjects(
  school: SchoolId,
  codes: Iterable<string>,
  end: "\n" | "",
): Promise<void> {
  const file = dataPath(school, "indices.json");
  const indices = (await readJsonIfPresent<Indices>(file)) ?? {};
  await writeJson(
    file,
    { ...indices, disciplines: [...new Set([...(indices.disciplines ?? []), ...codes])] },
    end,
  );
}
