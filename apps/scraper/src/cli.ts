/** `node src/cli.ts <step> [--school=<id>]`. See docs/data.md for what each step does. */

import { SCHOOLS } from "@uoplan/data/school";
import { check } from "./check.ts";
import { packAll } from "./pack/write.ts";
import { buildProfessors } from "./professors/build.ts";
import { scrapeRateMyProfessors } from "./professors/ratemyprofessors.ts";
import { SCRAPERS } from "./schools/index.ts";
import type { SchoolStep } from "./schools/types.ts";
import { readOptions } from "./shared/options.ts";
import type { Options } from "./shared/options.ts";
import { updateTerms } from "./terms.ts";

type Step = (options: Options) => Promise<unknown>;

const own =
  (step: SchoolStep): Step =>
  async (options) => {
    const run = SCRAPERS[options.school].steps[step];
    if (!run) throw new Error(`${SCHOOLS[options.school].name} has no step "${step}".`);
    await run(options);
  };

const STEPS: Record<string, Step> = {
  terms: ({ school }) => updateTerms(school),
  catalogue: own("catalogue"),
  schedules: own("schedules"),
  disciplines: own("disciplines"),
  dates: own("dates"),
  ratemyprofessors: ({ school }) => scrapeRateMyProfessors(school),
  feedback: own("feedback"),
  grades: own("grades"),
  professors: ({ school }) => buildProfessors(school),
  check: ({ school }) => check(school),
  pack: ({ out }) => packAll(out),
};

try {
  const { step = "", options } = readOptions(process.argv.slice(2));
  if (!Object.hasOwn(STEPS, step)) {
    throw new Error(`Choose a step: ${Object.keys(STEPS).join(", ")}. See docs/data.md.`);
  }
  await STEPS[step](options);
} catch (error) {
  console.error(error);
  process.exit(1);
}
