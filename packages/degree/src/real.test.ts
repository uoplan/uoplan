/** Runs over the packed data of each school, when it has been built. */

import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import { SchoolData } from "@uoplan/data";
import { describe, expect, it } from "vitest";
import { catalogueOf } from "./catalogue.ts";
import { evaluateDegree } from "./evaluate.ts";
import type { TakenCourse } from "./evaluate.ts";
import { statedCredits } from "./credits.ts";

/** UOPLAN_DATA is another folder that `pnpm scrape pack --out=…` wrote. */
const root =
  process.env.UOPLAN_DATA ?? path.join(import.meta.dirname, "../../../apps/web/public/data");
const read = (file: string) => JSON.parse(readFileSync(path.join(root, file), "utf8"));

describe.each(["uottawa", "carleton"])("%s", (school) => {
  const [index] = globSync(`${school}/index.*.json`, { cwd: root });

  it.skipIf(!index)(
    "adds most programs up to their stated credits, quickly",
    async () => {
      const data = new SchoolData(read(index), async (file) => read(file));
      const catalogue = catalogueOf(data);
      const year = Math.max(...data.index.programYears.map((y) => y.year));
      const summaries = await data.programs(year);
      const taken: TakenCourse[] = [...data.courses.values()]
        .filter((_, i, all) => i % Math.floor(all.length / 40) === 0)
        .slice(0, 40)
        .map(({ code, credits }) => ({ code, credits, status: "done" }));

      let [stated, matching] = [0, 0];
      const times: number[] = [];
      for (const { slug, title, level, file } of summaries) {
        if (level !== "undergraduate") continue;
        const programs = [{ id: slug, title, rules: await data.rules(file) }];
        const total = statedCredits(title);
        if (total > 0) {
          stated++;
          if (evaluateDegree({ programs, taken: [], catalogue }).total === total) matching++;
        }
        const start = performance.now();
        evaluateDegree({ programs, taken, catalogue });
        times.push(performance.now() - start);
      }
      expect(matching / stated).toBeGreaterThan(0.95);
      expect(times.toSorted((a, b) => a - b)[times.length >> 1]).toBeLessThan(5);
    },
    30_000,
  );
});
