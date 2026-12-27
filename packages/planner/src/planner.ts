/**
 * The student's plan and everything that changes it.
 *
 * A saved timetable is drawn from its own snapshot at once; the current sections
 * load behind it and are compared. Every change arranges the term again, which
 * takes about a millisecond once the sections are there.
 */

import type { Course, SchoolData } from "@uoplan/data";
import type { CourseCode, Section, Term, TermId } from "@uoplan/data/schema";
import { createStore } from "zustand/vanilla";
import type { StoreApi } from "zustand/vanilla";
import { sectionsOf } from "./calendar.ts";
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
import { distance, follow, goHome, homesIn, sameSections, settleIn } from "./homes.ts";
import type { Homes } from "./homes.ts";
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
  /** What the last change was, for the message that offers to undo it. */
  undo: {
    what: Change;
    /** One, or a list of several. */
    course?: string;
  } | null;
  /** Before each change to this term since the page was opened, the last one at the end. */
  past: Step[];
  /** What was undone, the next one to do again at the end. */
  future: Step[];
}

export interface Step {
  plan: Plan;
  preferences: Preferences;
  homes: Homes | null;
}

/** Another time for a class. */
export interface Place {
  /** Those that meet then, the one that is taken first. */
  sections: Section[];
  swap: Swap;
}

/** Steps kept to undo. */
const STEPS = 100;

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
  private homes: Homes | null = null;
  /** The ways each course was taken since the page was opened, the latest last. */
  private readonly seen = new Map<string, Record<string, string>[]>();
  /** Looking through the timetables is one step, however many are looked at. */
  private isLooking = false;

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
      past: [],
      future: [],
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
    this.forget();
    this.store.setState({ term, results: null, problem: null, changed: [] });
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

  /**
   * Puts one course in another's place.
   *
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
    if (term !== this.state.term) this.forget();
    this.store.setState({ term });
    this.remember("cleared");
    this.change({ ...emptyPlan, courses: Object.keys(timetable), timetable, pins: timetable });
    await this.arrange({ keep: true });
  }

  undo(): Promise<void> {
    return this.go("past", "future");
  }

  redo(): Promise<void> {
    return this.go("future", "past");
  }

  private go(from: "past" | "future", to: "past" | "future"): Promise<void> {
    const { term, [from]: steps, [to]: others } = this.state;
    const step = steps.at(-1);
    if (!step || !term) return Promise.resolve();
    const { plan, preferences, homes } = step;
    const now = this.step();
    this.isLooking = false;
    this.homes = homes;
    // All at once, so that a change is never saved in part.
    this.store.setState({
      plans: { ...this.state.plans, [term]: plan },
      preferences,
      undo: null,
      ...({ [from]: steps.slice(0, -1), [to]: [...others, now] } as Pick<
        PlannerState,
        "past" | "future"
      >),
    });
    return this.arrange({ keep: true });
  }

  /** Lets the message go. The change can still be undone. */
  forgetUndo(): void {
    this.store.setState({ undo: null });
  }

  // --- Sections and times ----------------------------------------------------

  /** Shows another of the timetables found. */
  show(at: number): void {
    const { results } = this.state;
    const timetable = results?.timetables[at];
    if (!results || !timetable) return;
    if (!this.isLooking) this.remember();
    this.isLooking = true;
    this.change({ timetable });
    this.store.setState({ results: { ...results, at }, changed: [] });
  }

  /**
   * Every other way of taking a course, and what each would move. Those that change the
   * least come first, and then those the student had before.
   */
  async swaps(code: CourseCode): Promise<Swap[]> {
    const { courses, timetable: now, pins } = this.plan;
    const loaded = await this.loaded([code, ...courses]);
    const { arranger, snapshots } = loaded;
    const wishes = this.wishes();
    const homes = homesIn(now, this.homes);
    this.see(now);

    // Another course that the student put somewhere can still make room. A full section
    // is no choice, except one that the student has or had.
    const has = (course: string, type: string, id: string) =>
      this.seen.get(this.keyOf(course))?.some((sections) => sections[type] === id);
    const isOpen = (timetable: Timetable) =>
      Object.keys(timetable).every((course) =>
        sectionsOf(timetable, snapshots, course).every(
          (s) => s.status !== "full" || has(course, s.type, s.id),
        ),
      );
    const others = Object.keys(pins).some((course) => course !== code);
    const found = [
      ...arranger.swaps(wishes, now, code),
      ...(others ? arranger.swaps({ ...wishes, pins: {} }, now, code) : []),
      ...(wishes.includeFull
        ? []
        : arranger
            .swaps({ ...wishes, pins: {}, includeFull: true }, now, code)
            .filter((swap) => isOpen(swap.timetable))),
    ];

    const isAllowed = this.checker(loaded);
    const best = new Map<string, Swap>();
    for (const swap of found) {
      const timetable = goHome(swap.timetable, homes, snapshots, isAllowed, code);
      const moves = Object.keys(now).filter(
        (course) => course !== code && !sameSections(now[course], timetable[course]),
      );
      const key = keyOfSections(swap.sections);
      const other = best.get(key);
      const next = { ...swap, timetable, moves };
      if (!other || compare(changes(next, code, homes), changes(other, code, homes)) < 0) {
        best.set(key, next);
      }
    }
    const had = this.seen.get(this.keyOf(code)) ?? [];
    const chosen = homes.of[code]?.chosen ?? {};
    const rank = (swap: Swap) => {
      const { sections } = swap;
      const types = Object.entries(sections);
      return [
        ...changes(swap, code, homes),
        types.filter(([type, id]) => chosen[type] !== id).length,
        types.filter(([type, id]) => now[code]?.[type] !== id).length,
        -had.findLastIndex((before) => sameSections(before, sections)),
      ];
    };
    return [...best.values()]
      .map((swap) => ({ swap, rank: rank(swap) }))
      .toSorted((a, b) => compare(a.rank, b.rank))
      .map(({ swap }) => swap);
  }

  /** The other times for a class of a course. */
  async places(code: CourseCode, type: string): Promise<Place[]> {
    const swaps = await this.swaps(code);
    const { snapshots, timetable } = this.plan;
    const all = (snapshots[code]?.sections ?? []).filter((s) => s.type === type);
    const timesOf = (section: Section | undefined) => JSON.stringify(section?.meetings ?? []);
    const now = timesOf(all.find((s) => s.id === timetable[code]?.[type]));
    const had = (this.seen.get(this.keyOf(code)) ?? []).map((sections) => sections[type]);
    // The one it had before, or else the best one.
    const homes = homesIn(timetable, this.homes);
    const rank = ({ section, swap }: { section: Section; swap: Swap }) => [
      ...changes(swap, code, homes),
      -had.lastIndexOf(section.id),
      -(section.rating ?? 0),
      -(section.grade ?? 0),
    ];
    const elsewhere = all.filter((s) => s.meetings.length > 0 && timesOf(s) !== now);
    return [...new Set(elsewhere.map(timesOf))].flatMap((times): Place[] => {
      const options = elsewhere
        .filter((section) => timesOf(section) === times)
        .flatMap((section) => {
          const swap = swapTo(swaps, type, section.id);
          return swap ? [{ section, swap }] : [];
        })
        .toSorted((a, b) => compare(rank(a), rank(b)));
      const [first] = options;
      return first ? [{ sections: options.map((o) => o.section), swap: first.swap }] : [];
    });
  }

  /** Takes a swap: its sections stay put from now on. `type`: the class that was chosen. */
  async take(code: CourseCode, swap: Swap, type?: string): Promise<void> {
    this.remember();
    const { timetable: now, pins } = this.plan;
    this.homes = settleIn(homesIn(now, this.homes), code, swap.timetable, type);
    this.see(swap.timetable);
    this.change({
      timetable: swap.timetable,
      // What had to make room for it is held where it is now.
      pins: pick(swap.timetable, [...Object.keys(pins), code]),
    });
    await this.arrange({ keep: true });
  }

  /** Lets the site choose the sections again. */
  async unpin(code?: CourseCode): Promise<void> {
    this.remember();
    const pins = { ...this.plan.pins };
    if (code) delete pins[code];
    this.change({ pins: code ? pins : {} });
    await this.arrange();
  }

  async block(blocked: Block[]): Promise<void> {
    this.remember();
    const homes = homesIn(this.plan.timetable, this.homes);
    this.change({ blocked: merged(blocked) });
    await this.arrange({ near: true, homes });
  }

  async prefer(changes: Partial<Preferences>): Promise<void> {
    this.remember();
    await this.setPreferences(changes);
  }

  private async setPreferences(changes: Partial<Preferences>): Promise<void> {
    this.store.setState({ preferences: { ...this.state.preferences, ...changes } });
    await this.arrange();
  }

  /** Lets go of what the student asked for, all of it at once. */
  async allow(rules: readonly Rule[]): Promise<void> {
    this.remember();
    const on = (rule: Rule) => rules.includes(rule);
    this.change({ ...(on("blocked") && { blocked: [] }), ...(on("pins") && { pins: {} }) });
    await this.setPreferences({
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

  /**
   * Adds courses until `choose` names none, or none of those fits: all of it is one step.
   * `choose` gets the courses there are by then, and names the best ones to add first.
   */
  async fill(
    choose: (courses: CourseCode[]) => Promise<CourseCode[]>,
    pace = 12,
  ): Promise<CourseCode[]> {
    const { turn } = this;
    const before = this.plan;
    let plan = before;
    const next = async (): Promise<Addition | undefined> => {
      const codes = await choose(plan.courses);
      for (let i = 0; i < codes.length; i += pace) {
        const some = codes.slice(i, i + pace);
        const { arranger } = await this.loaded([...plan.courses, ...some]);
        const options = { allowMoves: true, limit: 1 };
        const [found] = arranger.additions(this.wishes(plan), plan.timetable, some, options);
        if (found) return found;
      }
      return undefined;
    };
    for (let found = await next(); found; found = await next()) {
      const { course, timetable } = found;
      plan = { ...plan, courses: [...plan.courses, course], timetable };
    }
    const added = plan.courses.slice(before.courses.length);
    // The student did something else in the meantime.
    if (added.length === 0 || turn !== this.turn) return [];
    this.remember("added", added.join(", "));
    this.change({ courses: plan.courses });
    await this.arrange();
    return added;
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
   * - `homes`: where courses that have to move go back to when they can
   */
  private async arrange(how: How = {}): Promise<void> {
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
  private settle(loaded: LoadedTerm, how: How): void {
    const before = this.plan;
    this.see(before.timetable);
    const snapshots = pick(loaded.snapshots, before.courses);
    const found = loaded.arranger.arrange(this.wishes());
    const { timetables, at } = this.order(found, before, loaded, how);
    const timetable = timetables[at];
    if (timetable) {
      this.see(timetable);
      if (how.homes) this.homes = follow(how.homes, timetable);
    }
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
    loaded: LoadedTerm,
    how: How,
  ): { timetables: Timetable[]; at: number } {
    const { timetables } = found;
    const { arranger, snapshots } = loaded;
    const current = pick(before.timetable, before.courses);
    if (timetables.length === 0 || Object.keys(current).length === 0) return { timetables, at: 0 };
    if (!how.keep && !how.near) return { timetables, at: 0 };
    const at = timetables.findIndex((t) => same(t, current));
    if (how.keep && at >= 0) return { timetables, at };
    const canStay =
      at >= 0 ||
      (before.courses.every((c) => current[c]) &&
        changedCourses(before, current, snapshots).length === 0 &&
        this.isPossible(arranger, current));
    const moved = (t: Timetable) =>
      Object.keys(current).filter((c) => !sameSections(t[c], current[c])).length;
    const near = canStay ? current : timetables.reduce((a, b) => (moved(b) < moved(a) ? b : a));
    const first = how.homes ? goHome(near, how.homes, snapshots, this.checker(loaded)) : near;
    return { timetables: [first, ...timetables.filter((t) => !same(t, first))], at: 0 };
  }

  /** Tells whether a course may be taken that way by itself, as far as the student's rules go. */
  private checker({ arranger }: LoadedTerm) {
    const known = new Map<string, boolean>();
    return (course: CourseCode, sections: Record<string, string>): boolean => {
      const key = `${course} ${keyOfSections(sections)}`;
      const answer = known.get(key) ?? this.isPossible(arranger, { [course]: sections });
      known.set(key, answer);
      return answer;
    };
  }

  /** Whether these courses can be taken just so. */
  private isPossible(arranger: Arranger, timetable: Timetable): boolean {
    const courses = Object.keys(timetable);
    const { timetables } = arranger.arrange({ ...this.wishes(), courses, pins: timetable });
    // A course may also be possible without the types of class that are pinned.
    return timetables.some((other) => same(other, timetable));
  }

  private keyOf(code: CourseCode): string {
    return `${this.state.term} ${code}`;
  }

  /** Remembers how the courses are taken. */
  private see(timetable: Timetable): void {
    for (const [code, sections] of Object.entries(timetable)) {
      const key = this.keyOf(code);
      const before = this.seen.get(key) ?? [];
      this.seen.set(key, [...before.filter((other) => !sameSections(other, sections)), sections]);
    }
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

  private step(): Step {
    const { preferences } = this.state;
    return { plan: this.plan, preferences, homes: this.homes };
  }

  /** Before each change. Only one that has to be told about gets a message. */
  private remember(what?: Change, course?: string): void {
    this.isLooking = false;
    this.store.setState({
      past: [...this.state.past, this.step()].slice(-STEPS),
      future: [],
      undo: what ? { what, course } : null,
      changed: [],
    });
  }

  /** The steps are those of one term. */
  private forget(): void {
    this.isLooking = false;
    this.homes = null;
    this.store.setState({ past: [], future: [], undo: null });
  }
}

interface How {
  keep?: boolean;
  near?: boolean;
  homes?: Homes;
}

/**
 * How far it leaves the other courses from where the student has them, whether it brings
 * back the last timetable, and how many courses it moves.
 */
const changes = ({ timetable, moves }: Swap, code: CourseCode, homes: Homes): number[] => {
  const last = homes.earlier.at(-1);
  return [
    Object.keys(timetable)
      .filter((course) => course !== code)
      .reduce((all, course) => all + distance(homes, course, timetable[course]), 0),
    last && same(last, timetable) ? 0 : 1,
    moves.length,
  ];
};

const keyOfSections = (sections: Record<string, string>): string =>
  JSON.stringify(Object.entries(sections).toSorted(([a], [b]) => (a < b ? -1 : 1)));

/** Compares lists of numbers by the first that differs. */
const compare = (a: number[], b: number[]): number => {
  const i = a.findIndex((n, at) => n !== b[at]);
  return i < 0 ? 0 : a[i] - b[i];
};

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
export const swapTo = (swaps: Swap[], type: string, section: string): Swap | undefined =>
  swaps.find((swap) => swap.sections[type] === section);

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

const same = (a: Timetable, b: Timetable): boolean =>
  Object.keys(a).length === Object.keys(b).length &&
  Object.keys(a).every((code) => sameSections(a[code], b[code]));
