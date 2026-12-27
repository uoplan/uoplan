import type { Course } from "@uoplan/data";
import type { Plan } from "@uoplan/planner";
import { useMemo, useState } from "react";
import { courseCredits } from "../../app/credits.ts";
import { number, titleIn } from "../../app/format.ts";
import { useLeaving } from "../../app/motion.ts";
import { say } from "../../app/overlay.ts";
import { hasMouse } from "../../app/media.ts";
import { planner, usePlan, usePlanner } from "../../app/planner.ts";
import { courseTimes } from "../../app/sections.ts";
import {
  addSuggested,
  fillTerm,
  hasRoom,
  pickElective,
  useSuggestions,
} from "../../app/suggestions.ts";
import { defineText, plural, useLanguage, useText } from "../../app/text.ts";
import { Button } from "../../ui/Button.tsx";
import { CourseSearch } from "../../ui/CourseSearch.tsx";
import { Fold } from "../../ui/Fold.tsx";
import { Icon } from "../../ui/Icon.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import { CourseCard } from "./CourseCard.tsx";
import {
  closeSide,
  closeWith,
  openSide,
  point,
  takeFocus,
  toggleCourse,
  usePointed,
} from "./side.ts";
import type { CourseSide } from "./side.ts";
import css from "./Sidebar.module.css";

const text = defineText({
  en: {
    open: (code: string) => `${code}, sections and options`,
    swap: "Swap for another course",
    remove: "Remove",
    close: "Close",
    needed: "Next for your degree",
    popular: "Popular courses",
    fill: "Fill my term",
    noFill: "Nothing else for your degree fits around these classes",
    elective: "Pick an elective",
    noElective: "No elective fits around these classes",
    changed: "Its section changed, please check",
    checking: "Checking for section changes",
    offline: "Could not check for section changes",
    credits: "credits",
    course: "course",
    courses: "courses",
  },
  fr: {
    open: (code) => `${code}, sections et options`,
    swap: "Remplacer par un autre cours",
    remove: "Retirer",
    close: "Fermer",
    needed: "À suivre pour votre diplôme",
    popular: "Cours populaires",
    fill: "Remplir ma session",
    noFill: "Rien d’autre pour votre diplôme n’entre dans cet horaire",
    elective: "Un cours au choix",
    noElective: "Aucun cours au choix n’entre dans cet horaire",
    changed: "Sa section a changé, vérifiez-la",
    checking: "Vérification des sections",
    offline: "Impossible de vérifier les sections",
    credits: "crédits",
    course: "cours",
    courses: "cours",
  },
});

const add = (course: Course) => void planner.add(course.code);

export function Sidebar({ open }: { open: CourseSide | null }) {
  const t = useText(text);
  const { courses } = usePlan();
  const status = usePlanner((s) => s.status);
  return (
    <>
      <CourseSearch // On a phone the keyboard would cover half of the page.
        autoFocus={hasMouse && courses.length <= 1}
        onPick={add}
        except={courses}
      />
      <div className={`${css.below} quiet-bar`}>
        <div>
          <ChosenCourses open={open} />
          {courses.length > 0 && (
            <div className={css.foot}>
              {status !== "idle" && (
                <p
                  role="status"
                  className={css.status}
                  data-failed={status === "failed" || undefined}
                >
                  {status === "loading" ? t.checking : t.offline}
                </p>
              )}
              <p className={css.count}>
                <CourseCount />
              </p>
            </div>
          )}
        </div>
        <Suggestions count={Math.max(2, Math.min(5, 8 - courses.length))} />
        <div className={css.pick}>
          <FillButton />
          <ElectiveButton />
        </div>
      </div>
    </>
  );
}

const creditsIn = (plan: Plan): number =>
  plan.courses.reduce((sum, code) => sum + courseCredits(plan, code), 0);

/** "4 courses · 12 credits" */
export function CourseCount() {
  const t = useText(text);
  const language = useLanguage();
  const plan = usePlan();
  const credits = creditsIn(plan);
  const { length } = plan.courses;
  return (
    <>
      {length} {plural(language, length, t.course, t.courses)} · {number(language, credits, 2)}{" "}
      {t.credits}
    </>
  );
}

interface ChosenProps {
  swap?: boolean;
  /** The course that is unfolded in its place. */
  open?: CourseSide | null;
}

export function ChosenCourses({ swap = true, open }: ChosenProps) {
  const t = useText(text);
  const language = useLanguage();
  const plan = usePlan();
  const changed = usePlanner((s) => s.changed);
  const rows = useMemo(
    () =>
      plan.courses.map((code) => ({
        code,
        color: plan.colors[code],
        // Kept for a row on its way out.
        sub:
          courseTimes(language, plan, code) ||
          titleIn(language, plan.snapshots[code] ?? { title: "" }),
      })),
    [plan, language],
  );
  const pointed = usePointed((s) => s.course);
  const shown = useLeaving(rows, (row) => row.code);
  return (
    <ul className={css.courses}>
      {shown.map(({ item: { code, color, sub }, leaving }) => {
        const isOpen = open?.code === code && !leaving;
        return (
          <li
            key={code}
            data-open={isOpen || undefined}
            data-leaving={leaving || undefined}
            data-code={code}
            inert={leaving}
          >
            <div
              className={`${css.course} color-${color}`}
              data-lit={(code === pointed && !isOpen) || undefined}
              onPointerEnter={(event) => event.pointerType === "mouse" && point(code)}
              onPointerLeave={() => point()}
            >
              <button
                type="button"
                className={css.open}
                ref={(button) => takeFocus(code, button)}
                aria-label={t.open(code)}
                aria-expanded={open === undefined ? undefined : isOpen}
                onClick={() => toggleCourse(code)}
              >
                <b>{code}</b>
                <span>{sub}</span>
                {changed.includes(code) && (
                  <span className={css.changed}>
                    <Icon name="warning" size={14} />
                    {t.changed}
                  </span>
                )}
              </button>
              {swap && !isOpen && (
                <button
                  type="button"
                  className={css.action}
                  aria-label={`${t.swap}: ${code}`}
                  title={t.swap}
                  onClick={() => openSide({ show: "swap", code })}
                >
                  <Icon name="swap" />
                </button>
              )}
              {isOpen && (
                <button
                  type="button"
                  className={`${css.action} ${css.close}`}
                  aria-label={`${t.close}: ${code}`}
                  title={t.close}
                  onClick={closeSide}
                >
                  <Icon name="down" />
                </button>
              )}
              <button
                type="button"
                className={css.action}
                aria-label={`${t.remove}: ${code}`}
                title={t.remove}
                onClick={(event) => {
                  const remove = () => void planner.remove(code);
                  if (isOpen) closeWith(remove);
                  else remove();
                  // With the keyboard, one would otherwise start again at the top of the page.
                  if (event.detail === 0) {
                    document.querySelector<HTMLElement>("#side input")?.focus();
                  }
                }}
              >
                <Icon name="close" size={16} />
              </button>
            </div>
            <Fold open={isOpen}>{isOpen && <CourseCard side={open} />}</Fold>
          </li>
        );
      })}
    </ul>
  );
}

export function Suggestions({ count }: { count: number }) {
  const t = useText(text);
  const language = useLanguage();
  const { list, forDegree } = useSuggestions();
  const few = useMemo(() => list?.slice(0, count) ?? [], [list, count]);
  const shown = useLeaving(few, (course) => course.code);
  // The first of them take the place of their skeletons.
  const codes = few.map((course) => course.code).join();
  const [last, setLast] = useState({ codes, before: "" });
  if (last.codes !== codes) setLast({ codes, before: last.codes });
  const isNew = (code: string) => last.before !== "" && !last.before.split(",").includes(code);
  if (list?.length === 0) return null;
  return (
    <section className={css.suggestions}>
      <h2>{forDegree ? t.needed : t.popular}</h2>
      {list
        ? shown.map(({ key, item: course, leaving }) => (
            <button
              key={key}
              type="button"
              data-new={isNew(key) || undefined}
              data-leaving={leaving || undefined}
              inert={leaving}
              onClick={() => addSuggested(course)}
            >
              <span className="grow">
                <b>{course.code}</b>
                <span>{titleIn(language, course)}</span>
              </span>
              <Icon name="plus" />
            </button>
          ))
        : Array.from({ length: count }, (_, i) => <Skeleton key={i} height={57} />)}
    </section>
  );
}

/** Runs what a button does, and says so when it came to nothing. */
function usePick(pick: () => Promise<unknown>, nothing: string): [boolean, () => void] {
  const t = useText(text);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      if (!(await pick())) say(nothing);
    } catch {
      say(t.offline);
    } finally {
      setBusy(false);
    }
  };
  return [busy, () => void run()];
}

/** Adds what the degree still needs, up to a full term. */
export function FillButton() {
  const t = useText(text);
  const hasDegree = usePlanner((s) => (s.degree?.programs.length ?? 0) > 0);
  const credits = creditsIn(usePlan());
  const [busy, fill] = usePick(async () => (await fillTerm()).length > 0, t.noFill);
  if (!hasDegree || !(hasRoom(credits) || busy)) return null;
  return (
    <Button icon="degree" disabled={busy} onClick={fill}>
      {t.fill}
    </Button>
  );
}

function ElectiveButton() {
  const t = useText(text);
  const [busy, pick] = usePick(pickElective, t.noElective);
  return (
    <Button icon="plus" disabled={busy} onClick={pick}>
      {t.elective}
    </Button>
  );
}
