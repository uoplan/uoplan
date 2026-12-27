/**
 * Runs over the packed data of each school, when it has been built.
 *
 * A failure names its seed: `FUZZ_SEED=… pnpm --filter @uoplan/degree test real` repeats
 * it, as long as the data is the same. `FUZZ_RUNS=2000` looks longer.
 */

import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import { SchoolData } from "@uoplan/data";
import type { ProgramRule } from "@uoplan/data/schema";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { catalogueOf, courseKey } from "./catalogue.ts";
import { evaluateDegree, openNeeds } from "./evaluate.ts";
import type { Progress, Requirement, TakenCourse } from "./evaluate.ts";
import { statedCredits } from "./credits.ts";

/** UOPLAN_DATA is another folder that `pnpm scrape pack --out=…` wrote. */
const root =
  process.env.UOPLAN_DATA ?? path.join(import.meta.dirname, "../../../apps/web/public/data");
const read = (file: string) => JSON.parse(readFileSync(path.join(root, file), "utf8"));

const seed = Number(process.env.FUZZ_SEED) || undefined;
const numRuns = Number(process.env.FUZZ_RUNS) || 150;

const pick = <T>(all: readonly T[], n: number): T => all[n % all.length];

/** Every course code in the rules of a program, also those in its words. */
const namedIn = (rules: ProgramRule[]): string[] =>
  [...new Set(JSON.stringify(rules).match(/[A-Z]{3,4} ?\d{4,5}[A-Z]?/g) ?? [])].map((code) =>
    code.replace(/^([A-Z]+) ?/, "$1 "),
  );

/** The requirements courses go to: those with no parts, of the options that were chosen. */
const leaves = (requirement: Requirement): Requirement[] => {
  const { children, chosen } = requirement;
  if (children.length === 0) return [requirement];
  return (chosen === undefined ? children : [children[chosen]]).flatMap(leaves);
};

const summary = ({ total, done, planned, left, complete, unused }: Progress) => ({
  total,
  done,
  planned,
  left,
  complete,
  unused: unused.toSorted(),
});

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
      expect(times.toSorted((a, b) => a - b)[times.length >> 1]).toBeLessThan(15);
    },
    30_000,
  );

  it.skipIf(!index)(
    "counts the courses of any student right",
    async () => {
      const data = new SchoolData(read(index), async (file) => read(file));
      const catalogue = catalogueOf(data);
      const all = [...data.courses.values()].map((c) => c.code);
      const odd = [...data.courses.values()]
        .filter((c) => c.credits === 0 || catalogue.isExtra(c.code))
        .map((c) => c.code);
      expect(odd.length).toBeGreaterThan(0);
      const lists = await Promise.all(data.index.programYears.map((y) => data.programs(y.year)));

      const run = fc.asyncProperty(
        fc.nat(),
        fc.array(fc.nat(), { minLength: 1, maxLength: 3 }),
        // Mostly what the programs name, and some of anything, odd ones in particular.
        fc.array(
          fc.record({
            from: fc.constantFrom("named", "named", "named", "any", "odd"),
            n: fc.nat(),
            isDone: fc.boolean(),
          }),
          { maxLength: 45 },
        ),
        async (year, chosen, picks) => {
          const summaries = [...new Set(chosen.map((n) => pick(pick(lists, year), n)))];
          const programs = await Promise.all(
            summaries.map(async ({ slug, title, file }) => ({
              id: slug,
              title,
              rules: await data.rules(file),
            })),
          );
          const named = programs.map(({ rules }) => namedIn(rules));
          const names = named.flat();
          const taken = picks.map(({ from, n, isDone }): TakenCourse => {
            const code = pick(from === "any" ? all : from === "odd" ? odd : [...names, ...all], n);
            const credits = data.course(code)?.credits ?? catalogue.usualCredits;
            return { code, credits, status: isDone ? "done" : "planned" };
          });
          const evaluate = (courses: TakenCourse[]) =>
            evaluateDegree({ programs, taken: courses, catalogue });
          const progress = evaluate(taken);

          // The numbers add up, and no course gives more than it is worth.
          const worth = (status: string) => {
            const own = taken.filter((c) => c.status === status);
            const each = new Map(own.map((c) => [courseKey(c.code, catalogue), c.credits]));
            return [...each.values()].reduce((a, b) => a + b, 0);
          };
          const { total, done, planned, left } = progress;
          expect(done + planned + left).toBeCloseTo(total);
          expect(left).toBeGreaterThanOrEqual(0);
          expect(done).toBeLessThanOrEqual(worth("done"));
          expect(planned).toBeLessThanOrEqual(worth("planned"));

          const roots =
            programs.length === 1 ? [progress.requirements] : progress.requirements.map((r) => [r]);
          for (const [i, requirements] of roots.entries()) {
            const filled = requirements.flatMap(leaves);
            const used = filled.flatMap((r) => r.courses.map((c) => c.code));
            const isRepeatable = (code: string) => /^FLS |XXX$/.test(code);
            const once = used.filter((code) => !isRepeatable(code));
            expect(new Set(once).size, "a course counts twice").toBe(once.length);
            const keys = new Set(named[i].map((code) => courseKey(code, catalogue)));
            for (const requirement of filled) {
              expect(requirement.done + requirement.planned).toBeLessThanOrEqual(
                requirement.credits + 1e-9,
              );
              for (const { code } of requirement.courses) {
                const isOdd =
                  catalogue.isExtra(code) ||
                  (data.course(code) && data.course(code)!.credits === 0);
                if (!isOdd) continue;
                // Work terms and courses without credits only count where they are asked for.
                expect(keys.has(courseKey(code, catalogue)), `${code} fills a requirement`).toBe(
                  true,
                );
              }
            }
          }

          // The order does not matter, nor what was there for a moment.
          expect(summary(evaluate(taken.toReversed()))).toEqual(summary(progress));

          // One more course never leaves more to do.
          const [need] = openNeeds(progress);
          const next = need?.courses[0] ?? pick(all, year);
          const credits = data.course(next)?.credits ?? catalogue.usualCredits;
          const more = evaluate([...taken, { code: next, credits, status: "planned" }]);
          expect(more.left, `with ${next}`).toBeLessThanOrEqual(left + 1e-9);
        },
      );
      await fc.assert(run, { numRuns, ...(seed && { seed }) });
    },
    120_000,
  );
});
