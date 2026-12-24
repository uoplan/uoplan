/**
 * The student's plan and everything that changes it.
 *
 * A saved timetable is drawn from its own snapshot at once; the current sections
 * load behind it and are compared. Every change arranges the term again, which
 * takes about a millisecond once the sections are there.
 */

import type { Course, SchoolData } from "@uoplan/data";
import type { CourseCode, Term, TermId } from "@uoplan/data/schema";
import { createStore } from "zustand/vanilla";
import type { StoreApi } from "zustand/vanilla";
import type { CourseSnapshot, Snapshots } from "./calendar.ts";
import type {
  Addition,
  Arranged,
  Arranger,
  Block,
  Problem,
  Rule,
  Swap,
  Timetable,
  Wishes,
} from "./engine.ts";
import { COLORS, emptyPlan, readSaved, writeSaved } from "./state.ts";
import type { Degree, Plan, Preferences, Saved, Storage } from "./state.ts";
import type { SchoolId } from "@uoplan/data/school";

export interface Results {
  timetables: Timetable[];
  /** The one shown. */
  at: number;
  total: number;
  /** There are more than `total`. */
  more: boolean;
}

export type Change = "added" | "removed" | "swapped" | "cleared" | "never";

export interface PlannerState extends Saved {
  school: SchoolId;
  /**
   * - `idle`: nothing to work out
   * - `loading`: sections are on their way
   * - `failed`: they could not be loaded
   */
  status: "idle" | "loading" | "failed";
  results: Results | null;
  problem: Problem | null;
  /** Courses whose saved section changed or disappeared since the last visit. */
  changed: CourseCode[];
  /** What the last change was, for the undo message. */
  undo: {
    what: Change;
    /** One, or a list of several. */
    course?: string;
    plan: Plan;
    preferences: Preferences;
  } | null;
}

export interface PlannerParts {
  school: SchoolId;
  data: () => Promise<SchoolData>;
  /** A fresh engine for one term. */
  arranger: () => Promise<Arranger>;
  storage?: Storage;
}

interface LoadedTerm {
  arranger: Arranger;
  subjects: Set<string>;
  snapshots: Snapshots;
}

export class Planner {
  readonly store: StoreApi<PlannerState>;
  private readonly terms = new Map<TermId, Promise<LoadedTerm>>();
  /** Counts changes, so that an answer to an old question is dropped. */
  private turn = 0;

  constructor(private readonly parts: PlannerParts) {
    const saved = readSaved(parts.storage, parts.school);
    this.store = createStore<PlannerState>(() => ({
      ...saved,
      school: parts.school,
      status: "idle",
      results: null,
      problem: null,
      changed: [],
      undo: null,
    }));
    this.store.subscribe((state, before) => {
      const keys = ["term", "terms", "plans", "preferences", "degree"] as const;
      if (keys.every((k) => state[k] === before[k])) return;
      const { version, term, terms, plans, preferences, degree } = state;
      writeSaved(parts.storage, parts.school, { version, term, terms, plans, preferences, degree });
    });
  }

  private get state(): PlannerState {
    return this.store.getState();
  }

  /** The plan of the term shown. */
  get plan(): Plan {
    return planOf(this.state);
  }

  /** Loads what the saved plan needs and picks a term when there is none. */
  async start(): Promise<void> {
    try {
      const { index } = await this.parts.data();
      const { term, plans } = this.state;
      const known = index.terms.some((t) => t.id === term);
      // A finished term stays for the degree page, but planning moves on.
      const next = known ? term : defaultTerm(index.terms);
      const kept = this.state.terms.filter(
        (t) => plans[t.id] && !index.terms.some((now) => now.id === t.id),
      );
      this.store.setState({ term: next, terms: [...kept, ...index.terms] });
      await this.arrange({ keep: true });
    } catch {
      this.store.setState({ status: "failed" });
    }
  }

  chooseTerm(term: TermId): Promise<void> {
    this.store.setState({ term, results: null, problem: null, changed: [], undo: null });
    return this.arrange({ keep: true });
  }

  // --- Courses ---------------------------------------------------------------

  async add(code: CourseCode): Promise<void> {
    if (this.plan.courses.includes(code)) return;
    this.remember("added", code);
    this.change({ courses: [...this.plan.courses, code] });
    await this.arrange();
  }

  async remove(...codes: CourseCode[]): Promise<void> {
    const gone = codes.filter((code) => this.plan.courses.includes(code));
    if (gone.length === 0) return;
    this.remember("removed", gone.join(", "));
    this.change(gone.reduce(without, this.plan));
    // Taking a course away never moves the others.
    await this.arrange({ keep: true });
  }

  /** Removes a course and never suggests it again. */
  async never(code: CourseCode): Promise<void> {
    this.remember("never", code);
    const { preferences } = this.state;
    const never = [...new Set([...preferences.never, code])];
    this.store.setState({ preferences: { ...preferences, never } });
    this.change(without(this.plan, code));
    await this.arrange({ keep: true });
  }

  /** Puts one course in another's place. */
  /**
   * `make` runs the change, all of it at once: the page can go from the old
   * timetable to the new one in one step, without one in between.
   */
  async exchange(
    out: CourseCode,
    into: CourseCode,
    make = (change: () => void) => change(),
  ): Promise<void> {
    const turn = ++this.turn;
    const loaded = await this.loaded([...this.plan.courses, into]).catch(() => null);
    if (turn !== this.turn) return;
    make(() => {
      this.remember("swapped", into);
      const { courses } = this.plan;
      this.change({
        ...without(this.plan, out),
        courses: courses
          .map((c) => (c === out ? into : c))
          .filter((c, i, all) => all.indexOf(c) === i),
      });
      if (loaded) this.settle(loaded, { near: true });
      // Tries again, and says so if that fails.
      else void this.arrange({ near: true });
    });
  }

  async clear(): Promise<void> {
    this.remember("cleared");
    this.change(emptyPlan);
    await this.arrange();
  }

  /** Opens a timetable made elsewhere: a shared link or an import. */
  async open(term: TermId, timetable: Timetable): Promise<void> {
    this.store.setState({ term });
    this.remember("cleared");
    this.change({ ...emptyPlan, courses: Object.keys(timetable), timetable, pins: timetable });
    await this.arrange({ keep: true });
  }

  undo(): Promise<void> {
    const { undo, term } = this.state;
    if (!undo || !term) return Promise.resolve();
    this.change(undo.plan);
    this.store.setState({ undo: null, preferences: undo.preferences });
    return this.arrange({ keep: true });
  }

  forgetUndo(): void {
    this.store.setState({ undo: null });
  }

  // --- Sections and times ----------------------------------------------------

  /** Shows another of the timetables found. */
  show(at: number): void {
    const { results } = this.state;
    const timetable = results?.timetables[at];
    if (!results || !timetable) return;
    this.change({ timetable });
    this.store.setState({ results: { ...results, at }, changed: [] });
  }

  /** Every other way of taking a course, and what each would move. */
  async swaps(code: CourseCode): Promise<Swap[]> {
    const { arranger } = await this.loaded([code]);
    return arranger.swaps(this.wishes(), this.plan.timetable, code);
  }

  /** Takes a swap: its sections stay put from now on. */
  async take(code: CourseCode, swap: Swap): Promise<void> {
    this.change({
      timetable: swap.timetable,
      pins: { ...this.plan.pins, [code]: swap.sections },
    });
    await this.arrange({ keep: true });
  }

  /** Lets the site choose the sections again. */
  async unpin(code?: CourseCode): Promise<void> {
    const pins = { ...this.plan.pins };
    if (code) delete pins[code];
    this.change({ pins: code ? pins : {} });
    await this.arrange();
  }

  async block(blocked: Block[]): Promise<void> {
    this.change({ blocked: merged(blocked) });
    await this.arrange({ near: true });
  }

  async prefer(changes: Partial<Preferences>): Promise<void> {
    this.store.setState({ preferences: { ...this.state.preferences, ...changes } });
    await this.arrange();
  }

  /** Lets go of what the student asked for, all of it at once. */
  async allow(rules: readonly Rule[]): Promise<void> {
    const on = (rule: Rule) => rules.includes(rule);
    this.change({ ...(on("blocked") && { blocked: [] }), ...(on("pins") && { pins: {} }) });
    await this.prefer({
      ...(on("earliest") && { earliest: undefined }),
      ...(on("latest") && { latest: undefined }),
      ...(on("daysOff") && { daysOff: [] }),
      ...(on("place") && { place: undefined }),
      ...(on("includeFull") && { includeFull: true }),
    });
  }

  setDegree(degree: Degree | null): void {
    this.store.setState({ degree });
  }

  /** Which of these courses fit beside the current classes, or in place of one of them. */
  async fitting(
    codes: CourseCode[],
    { instead, ...options }: { instead?: CourseCode; allowMoves?: boolean; limit?: number } = {},
  ): Promise<Addition[]> {
    const plan = instead ? without(this.plan, instead) : this.plan;
    const { arranger } = await this.loaded([...plan.courses, ...codes]);
    return arranger.additions(this.wishes(plan), plan.timetable, codes, options);
  }

  /** Adds the first of these courses that fits. Returns it, or null if none does. */
  async addFirstFitting(candidates: Course[]): Promise<CourseCode | null> {
    // A few at a time, so that only the sections of the likely ones load.
    for (let i = 0; i < candidates.length; i += 12) {
      const codes = candidates.slice(i, i + 12).map((c) => c.code);
      const [found] = await this.fitting(codes, { limit: 1 });
      if (found) {
        await this.add(found.course);
        return found.course;
      }
    }
    return null;
  }

  // --- Working it out --------------------------------------------------------

  wishes(plan = this.plan): Wishes {
    const { priorities, earliest, latest, daysOff, place, includeFull } = this.state.preferences;
    const { courses, pins, blocked } = plan;
    return { courses, pins, blocked, priorities, earliest, latest, daysOff, place, includeFull };
  }

  /**
   * Finds the timetables for the current plan.
   * - `keep`: the timetable shown stays first as long as it is still possible
   * - `near`: the first is the one that changes the fewest courses
   */
  private async arrange(how: { keep?: boolean; near?: boolean } = {}): Promise<void> {
    const turn = ++this.turn;
    const before = this.plan;
    const { term } = this.state;
    if (!term || before.courses.length === 0) {
      this.store.setState({ status: "idle", results: null, problem: null, changed: [] });
      return;
    }
    this.store.setState({ status: "loading" });
    let loaded: LoadedTerm;
    try {
      loaded = await this.loaded(before.courses);
    } catch {
      if (turn === this.turn) this.store.setState({ status: "failed" });
      return;
    }
    if (turn === this.turn) this.settle(loaded, how);
  }

  /** Puts the best timetables for the current courses in place. */
  private settle(loaded: LoadedTerm, how: { keep?: boolean; near?: boolean }): void {
    const before = this.plan;
    const snapshots = pick(loaded.snapshots, before.courses);
    const found = loaded.arranger.arrange(this.wishes());
    const { timetables, at } = this.order(found, before, loaded, how);
    const timetable = timetables[at];
    this.change({ snapshots, ...(timetable ? { timetable } : {}) });
    this.store.setState({
      status: "idle",
      problem: found.problem,
      results: timetable
        ? { timetables, at, total: Math.max(found.total, timetables.length), more: found.more }
        : null,
      changed: how.keep && timetable ? changedCourses(before, timetable, snapshots) : [],
    });
  }

  private order(
    found: Arranged,
    before: Plan,
    { arranger, snapshots }: LoadedTerm,
    how: { keep?: boolean; near?: boolean },
  ): { timetables: Timetable[]; at: number } {
    const { timetables } = found;
    const current = pick(before.timetable, before.courses);
    if (timetables.length === 0 || Object.keys(current).length === 0) return { timetables, at: 0 };
    if (how.keep) {
      const at = timetables.findIndex((t) => same(t, current));
      if (at >= 0) return { timetables, at };
      const complete = before.courses.every((c) => current[c]);
      const real = complete && changedCourses(before, current, snapshots).length === 0;
      if (real && arranger.arrange({ ...this.wishes(), pins: current }).total > 0) {
        return { timetables: [current, ...timetables], at: 0 };
      }
    }
    if (how.keep || how.near) {
      const moved = (t: Timetable) =>
        Object.keys(current).filter((c) => !sameSections(t[c], current[c])).length;
      const nearest = timetables.reduce((a, b) => (moved(b) < moved(a) ? b : a));
      return { timetables: [nearest, ...timetables.filter((t) => t !== nearest)], at: 0 };
    }
    return { timetables, at: 0 };
  }

  /** The current term's engine, with the subjects of `codes` in it. */
  private async loaded(codes: CourseCode[]): Promise<LoadedTerm> {
    const { term } = this.state;
    if (!term) throw new Error("No term chosen");
    let promise = this.terms.get(term);
    if (!promise) {
      promise = this.parts
        .arranger()
        .then((arranger) => ({ arranger, subjects: new Set(), snapshots: {} }));
      this.terms.set(term, promise);
      promise.catch(() => this.terms.delete(term));
    }
    const [loaded, data] = await Promise.all([promise, this.parts.data()]);
    const subjects = new Set(codes.map((c) => c.split(" ")[0]));
    await Promise.all(
      [...subjects].map(async (subject) => {
        if (loaded.subjects.has(subject)) return;
        const { courses, people } = await data.sections(term, subject);
        if (loaded.subjects.has(subject)) return;
        loaded.arranger.load(courses);
        for (const { code, sections } of courses) {
          loaded.snapshots[code] = snapshot(data.course(code), sections, people);
        }
        loaded.subjects.add(subject);
      }),
    );
    return loaded;
  }

  private change(changes: Partial<Plan>): void {
    const { term, plans } = this.state;
    if (!term) return;
    const plan = { ...this.plan, ...changes };
    if (changes.courses) plan.colors = colorsFor(plan);
    this.store.setState({ plans: { ...plans, [term]: plan } });
  }

  private remember(what: Change, course?: string): void {
    const { preferences } = this.state;
    this.store.setState({ undo: { what, course, plan: this.plan, preferences }, changed: [] });
  }
}

/** Blocks that overlap become one. */
export function merged(blocks: readonly Block[]): Block[] {
  const all: Block[] = [];
  for (const block of blocks.toSorted((a, b) => a.day - b.day || a.start - b.start)) {
    const last = all.at(-1);
    if (last && last.day === block.day && block.start < last.end) {
      all[all.length - 1] = { ...last, end: Math.max(last.end, block.end) };
    } else all.push(block);
  }
  return all;
}

/** The way of taking a course with this section that changes the least. */
export function swapTo(
  swaps: Swap[],
  now: Record<string, string>,
  type: string,
  section: string,
): Swap | undefined {
  const changes = (swap: Swap) =>
    swap.moves.length * 10 +
    Object.entries(swap.sections).filter(([t, id]) => t !== type && now[t] !== id).length;
  return swaps
    .filter((swap) => swap.sections[type] === section)
    .sort((a, b) => changes(a) - changes(b))
    .at(0);
}

export const planOf = (state: Pick<Saved, "term" | "plans">): Plan =>
  (state.term && state.plans[state.term]) || emptyPlan;

/** The term most students are planning: the next one to start, else the last. */
export function defaultTerm(terms: Term[], now = new Date()): TermId | null {
  const soon = new Date(now.getTime() - 14 * 86_400_000).toISOString().slice(0, 10);
  const next = terms.find((t) => t.starts > soon && t.season !== "summer");
  return (next ?? terms.find((t) => t.starts > soon) ?? terms.at(-1))?.id ?? null;
}

function snapshot(
  course: Course | undefined,
  sections: CourseSnapshot["sections"],
  people: CourseSnapshot["people"],
): CourseSnapshot {
  const refs = new Set(sections.flatMap((s) => [...(s.professors ?? []), ...(s.likely ?? [])]));
  return {
    title: course?.title ?? "",
    credits: course?.credits ?? 0,
    sections,
    people: Object.fromEntries(Object.entries(people).filter(([ref]) => refs.has(Number(ref)))),
  };
}

/** What is needed to draw a timetable that is not the student's own. */
export async function loadSnapshots(
  data: SchoolData,
  term: TermId,
  codes: CourseCode[],
): Promise<Snapshots> {
  const subjects = [...new Set(codes.map((c) => c.split(" ")[0]))];
  const files = await Promise.all(subjects.map((subject) => data.sections(term, subject)));
  return Object.fromEntries(
    files.flatMap(({ courses, people }) =>
      courses
        .filter((c) => codes.includes(c.code))
        .map((c) => [c.code, snapshot(data.course(c.code), c.sections, people)]),
    ),
  );
}

/** Courses whose chosen section is gone, or meets at other times than remembered. */
function changedCourses(before: Plan, now: Timetable, snapshots: Snapshots): CourseCode[] {
  const times = (from: Snapshots, code: CourseCode) =>
    JSON.stringify(
      Object.entries(before.timetable[code]).map(
        ([type, id]) =>
          from[code]?.sections.find((s) => s.type === type && s.id === id)?.meetings ?? null,
      ),
    );
  return Object.keys(before.timetable).filter(
    (code) =>
      now[code] &&
      before.snapshots[code] &&
      times(before.snapshots, code) !== times(snapshots, code),
  );
}

/** Keeps the colours there are and gives new courses the least used one. */
function colorsFor({ courses, colors }: Plan): Plan["colors"] {
  const result = pick(colors, courses);
  for (const code of courses) {
    if (code in result) continue;
    const used = Object.values(result);
    const times = Array.from({ length: COLORS }, (_, c) => used.filter((u) => u === c).length);
    result[code] = times.indexOf(Math.min(...times));
  }
  return result;
}

function without(plan: Plan, code: CourseCode): Plan {
  const drop = <T>(record: Record<string, T>) =>
    Object.fromEntries(Object.entries(record).filter(([key]) => key !== code));
  return {
    ...plan,
    courses: plan.courses.filter((c) => c !== code),
    timetable: drop(plan.timetable),
    pins: drop(plan.pins),
    snapshots: drop(plan.snapshots),
  };
}

function pick<T>(record: Record<string, T>, keys: string[]): Record<string, T> {
  return Object.fromEntries(keys.flatMap((k) => (k in record ? [[k, record[k]]] : [])));
}

const sameSections = (
  a: Record<string, string> | undefined,
  b: Record<string, string> | undefined,
): boolean => {
  const [x, y] = [Object.entries(a ?? {}), b ?? {}];
  return x.length === Object.keys(y).length && x.every(([type, id]) => y[type] === id);
};

const same = (a: Timetable, b: Timetable): boolean =>
  Object.keys(a).length === Object.keys(b).length &&
  Object.keys(a).every((code) => sameSections(a[code], b[code]));
