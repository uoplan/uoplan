import fs from "node:fs/promises";
import path from "node:path";
import { SCHOOLS } from "@uoplan/data/school";
import type { SchoolId } from "@uoplan/data/school";
import type { SchedulesData } from "../schedules/types.ts";
import { SCRAPERS } from "../schools/index.ts";
import { readJson, readJsonIfPresent, writeJson } from "../shared/json.ts";
import { dataPath } from "../shared/paths.ts";
import { buildProfessorRegistry } from "./registry.ts";
import type { NamedInput, Overrides } from "./registry.ts";

/** Reads `<folder>/<folder>.<number>.json` one by one, since they can be very large. */
async function* readNumbered<T>(school: SchoolId, folder: string): AsyncGenerator<T> {
  const names = await fs.readdir(dataPath(school, folder)).catch(() => []);
  for (const name of names.filter((n) => /^\w+\.\d+\.json$/.test(n)).sort()) {
    yield await readJson<T>(path.join(dataPath(school, folder), name));
  }
}

/** Writes `professors.json` from the names in all other files. */
export async function buildProfessors(school: SchoolId): Promise<void> {
  const { has } = SCHOOLS[school];
  const { instructorName = (name: string) => name } = SCRAPERS[school];
  const read = <T>(name: string) => readJsonIfPresent<T>(dataPath(school, name));

  const rmp = await read<{ professors: NamedInput[] }>("ratemyprofessors.json");
  const graded = has.grades
    ? await read<{ sections: Partial<NamedInput>[] }[]>("grades.json")
    : undefined;
  const grades = (graded ?? []).flatMap((course) =>
    course.sections.flatMap(({ name, legacyId }) => (name ? { name, legacyId } : [])),
  );

  const schedules = new Set<string>();
  for await (const term of readNumbered<SchedulesData>(school, "schedules")) {
    for (const section of term.schedules.flatMap((c) => Object.values(c.components).flat())) {
      for (const { instructor } of section.times) {
        if (instructor) schedules.add(instructorName(instructor));
      }
    }
  }

  const feedback = new Set<string>();
  if (has.surveys) {
    type Surveys = { sections: { professor: string }[] }[];
    for await (const term of readNumbered<Surveys>(school, "feedback")) {
      for (const { professor } of term.flatMap((course) => course.sections)) {
        if (professor) feedback.add(professor);
      }
    }
  }

  const professors = buildProfessorRegistry({
    rmp: rmp?.professors ?? [],
    grades,
    schedules: [...schedules],
    feedback: [...feedback],
    overrides: await read<Overrides>("professors.overrides.json"),
  });
  await writeJson(dataPath(school, "professors.json"), { professors });
  console.log(`${professors.length} professors`);
}
