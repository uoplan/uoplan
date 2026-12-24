import { catalogueYears } from "../../../catalogue/indices.ts";
import { readJson } from "../../../shared/json.ts";
import { dataPath } from "../../../shared/paths.ts";
import { normalizeCode } from "./distribution.ts";

/** Every course of every year. `grades.json` lists them all, with or without grades. */
export async function readCatalogueCodes(): Promise<Set<string>> {
  const codes = new Set<string>();
  for (const year of await catalogueYears("uottawa")) {
    const file = dataPath("uottawa", "catalogue", `catalogue.${year}.json`);
    const { courses } = await readJson<{ courses: { code: string }[] }>(file);
    for (const { code } of courses) codes.add(normalizeCode(code));
  }
  return codes;
}
