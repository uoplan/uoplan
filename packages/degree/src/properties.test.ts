import type { ProgramRule } from "@uoplan/data/schema";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { assign } from "./assign.ts";
import type { Item } from "./assign.ts";
import type { Requirement, TakenCourse } from "./evaluate.ts";
import { catalogue, course, elective, evaluate, from, inSubject } from "./fixtures.ts";

const code = fc.constantFrom(
  "CSI 1100",
  "CSI 1500",
  "CSI 2110",
  "CSI 3120",
  "MAT 1320",
  "MAT 2141",
  "MAT 3341",
  "HIS 1100",
  "HIS 2100",
  "HIS 3100",
  "SEM 1000",
  "CSI 4900",
  "OLD 1000",
  "XYZ 1000",
);
const taken = fc.array(
  fc.record({ code, status: fc.constantFrom("done" as const, "planned" as const) }),
  { maxLength: 9 },
);
const withCredits = (courses: Pick<TakenCourse, "code" | "status">[]): TakenCourse[] =>
  courses.map((c) => ({ ...c, credits: catalogue.course(c.code)?.credits ?? 3 }));

const credits = fc.constantFrom(3, 6, 9);
const subject = fc.constantFrom("CSI", "MAT", "HIS");
const simpleRule: fc.Arbitrary<ProgramRule> = fc.oneof(
  code.map((c) => course(c)),
  fc
    .tuple(credits, fc.uniqueArray(code, { minLength: 1, maxLength: 4 }))
    .map(([n, codes]) => from(n, codes.join(","))),
  fc.tuple(credits, subject).map(([n, s]) => inSubject(n, s)),
  fc.tuple(credits, subject).map(([n, s]) => inSubject(n, s, [1000])),
  credits.map(elective),
);
const program = fc.array(
  fc.oneof(
    { weight: 4, arbitrary: simpleRule },
    {
      weight: 1,
      arbitrary: fc
        .array(fc.array(simpleRule, { minLength: 1, maxLength: 2 }), { minLength: 1, maxLength: 3 })
        .map((options): ProgramRule => ({
          type: "options_group",
          options: options.map((rows, i) => ({
            type: "and",
            title: `Option ${i + 1}`,
            options: rows,
          })),
        })),
    },
  ),
  { maxLength: 6 },
);

const leaves = (requirement: Requirement): Requirement[] =>
  requirement.kind === "one"
    ? leaves(requirement.children[requirement.chosen ?? 0])
    : requirement.children.length > 0
      ? requirement.children.flatMap(leaves)
      : [requirement];

const runs = { numRuns: 400 };

describe("evaluateDegree", () => {
  it("uses each course once and never counts more than was taken", () => {
    fc.assert(
      fc.property(program, taken, (rules, courses) => {
        const input = withCredits(courses);
        const progress = evaluate(rules, input);
        const used = progress.requirements.flatMap(leaves).flatMap((r) => r.courses);
        expect([...used.map((c) => c.code), ...progress.unused].toSorted()).toEqual(
          input.map((c) => c.code).toSorted(),
        );
        for (const status of ["done", "planned"] as const) {
          const available = input.filter((c) => c.status === status);
          expect(progress[status]).toBeLessThanOrEqual(
            available.reduce((all, c) => all + c.credits, 0),
          );
        }
        expect(progress.total).toBe(progress.done + progress.planned + progress.left);
      }),
      runs,
    );
  });

  it("never leaves more to do after one more course", () => {
    fc.assert(
      fc.property(program, taken, code, (rules, courses, more) => {
        const before = evaluate(rules, withCredits(courses));
        const after = evaluate(rules, withCredits([...courses, { code: more, status: "done" }]));
        expect(after.left).toBeLessThanOrEqual(before.left);
      }),
      runs,
    );
  });

  // Found by the test above: with three groups of options, one at a time is not enough.
  it("finds the options that fit best together", () => {
    const oneOf = (...options: ProgramRule[][]): ProgramRule => ({
      type: "options_group",
      options: options.map((rows, i) => ({ type: "and", title: `Option ${i + 1}`, options: rows })),
    });
    const csi1000 = inSubject(3, "CSI", [1000]);
    const rules = [
      oneOf([csi1000, elective(6)], [from(3, "CSI 1100")], [course("CSI 1100")]),
      oneOf([course("CSI 1100")], [csi1000]),
      inSubject(3, "HIS"),
      elective(3),
      oneOf([csi1000], [csi1000], [inSubject(3, "CSI")]),
    ];
    const courses = ["HIS 3100", "MAT 2141", "CSI 3120", "CSI 1100"].map((c) => ({
      code: c,
      status: "done" as const,
    }));
    const left = (more: typeof courses) => evaluate(rules, withCredits([...courses, ...more])).left;
    expect(left([])).toBe(3);
    expect(left([{ code: "HIS 2100", status: "done" }])).toBe(3);
  });

  it("does not depend on the order of the courses", () => {
    fc.assert(
      fc.property(program, taken, fc.infiniteStream(fc.nat()), (rules, courses, keys) => {
        const shuffled = courses
          .map((c) => ({ c, key: keys.next().value }))
          .toSorted((a, b) => a.key - b.key)
          .map(({ c }) => c);
        expect(evaluate(rules, withCredits(shuffled))).toEqual(
          evaluate(rules, withCredits(courses)),
        );
      }),
      runs,
    );
  });

  it("accepts any tree of rules", () => {
    const types = [
      ...(["course", "elective", "group", "pick", "options_group", "discipline_elective"] as const),
      ...(["free_elective", "non_discipline_elective", "faculty_elective"] as const),
      ...(["section", "and", "or_group", "or_course"] as const),
    ];
    const title = fc.oneof(
      fc.string(),
      fc.constantFrom("or", "and", "Alternative", "Option 1", "a. Thesis pathway", "1. 1.0 credit"),
      fc.constantFrom("Excluding:", "or MAT 1320 [0.5]", "List A", "3 units from the list below"),
    );
    const { rule } = fc.letrec<{ rule: ProgramRule }>((tie) => ({
      rule: fc.record(
        {
          type: fc.constantFrom(...types),
          title,
          code,
          credits: fc.constantFrom(0, 0.5, 3, 12, 1004),
          subjects: fc.array(fc.record({ subject })),
          levels: fc.array(fc.constantFrom(1000, 2000)),
          except: fc.array(subject),
          faculty: fc.string(),
          indented: fc.constant(true as const),
          options: fc.array(tie("rule"), { maxLength: 4, depthIdentifier: "rules" }),
        },
        { requiredKeys: ["type"] },
      ),
    }));
    fc.assert(
      fc.property(fc.array(rule, { maxLength: 6 }), taken, (rules, courses) => {
        const progress = evaluate(rules, withCredits(courses));
        expect(progress.left).toBeGreaterThanOrEqual(0);
        expect(Number.isFinite(progress.total)).toBe(true);
      }),
      runs,
    );
  });
});

/** Credits filled by the best of all possible assignments. */
function mostCredits(items: Item[], needs: number[]): number {
  const filled = needs.map(() => 0);
  const place = (i: number): number => {
    if (i === items.length) {
      return needs.reduce((all, need, slot) => all + Math.min(need, filled[slot]), 0);
    }
    let best = place(i + 1);
    for (const slot of items[i].slots) {
      filled[slot] += items[i].credits;
      best = Math.max(best, place(i + 1));
      filled[slot] -= items[i].credits;
    }
    return best;
  };
  return place(0);
}

describe("assign", () => {
  const problem = (sizes: number[]) =>
    fc.array(fc.constantFrom(3, 6, 9), { minLength: 1, maxLength: 4 }).chain((needs) =>
      fc.record({
        needs: fc.constant(needs),
        items: fc.array(
          fc.record({
            credits: fc.constantFrom(...sizes),
            isDone: fc.boolean(),
            slots: fc.subarray(needs.map((_, i) => i)),
          }),
          { maxLength: 7 },
        ),
      }),
    );
  const solve = ({
    items,
    needs,
  }: {
    items: Omit<Item, "ranks" | "isPinned">[];
    needs: number[];
  }) => {
    const all = items.map((item) => ({
      ...item,
      ranks: item.slots.map((s) => (s * 7) % 5),
      isPinned: false,
    }));
    const { slotOf } = assign(all, needs);
    const filled = needs.map((need, slot) =>
      Math.min(
        need,
        all.reduce((sum, item, i) => sum + (slotOf[i] === slot ? item.credits : 0), 0),
      ),
    );
    return { found: filled.reduce((a, b) => a + b, 0), best: mostCredits(all, needs) };
  };

  it("fills as much as any assignment could", () => {
    fc.assert(
      fc.property(problem([3]), (p) => {
        const { found, best } = solve(p);
        expect(found).toBe(best);
      }),
      { numRuns: 1500 },
    );
  });

  // This is a packing problem, so a rare miss is accepted: 4 in 20000 random ones.
  it("nearly always does so with courses of different sizes", () => {
    const samples = fc.sample(problem([3, 3, 3, 6]), { numRuns: 3000, seed: 1 }).map(solve);
    expect(samples.filter(({ found, best }) => found < best).length).toBeLessThan(5);
  });
});
