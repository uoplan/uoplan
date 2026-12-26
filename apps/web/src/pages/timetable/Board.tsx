import { allMeetings, assignLanes, classSlots, termWeeks } from "@uoplan/planner";
import type { ClassSlot, Plan } from "@uoplan/planner";
import { useEffect, useMemo, useState } from "react";
import { classType } from "../../app/classTypes.ts";
import { hasMouse, usePhone } from "../../app/media.ts";
import { useLeaving } from "../../app/motion.ts";
import { createPortal } from "react-dom";
import { openOverlay } from "../../app/overlay.ts";
import { planner, usePlan, usePlanner, useTerm } from "../../app/planner.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { listOf } from "../../app/patterns.ts";
import { Button, IconButton } from "../../ui/Button.tsx";
import css from "./Board.module.css";
import { NoFit } from "./NoFit.tsx";
import {
  closeSide,
  openSide,
  point,
  takeFocus,
  toggleCourse,
  usePointed,
  useSide,
} from "./side.ts";
import { TermSelect } from "./TermSelect.tsx";
import { Week } from "./Week.tsx";
import type { Spot } from "./Week.tsx";
import { Weeks } from "./Weeks.tsx";

const text = defineText({
  en: {
    after10: "Start after 10",
    fridays: "Fridays off",
    preferences: "Preferences",
    previous: "Previous timetable",
    next: "Next timetable",
    position: (at: number, of: number) => `${at} of ${of}`,
    none: "No fit",
    save: "Save",
    undo: "Undo",
    redo: "Redo",
    section: (id: string) => `Section ${id}`,
    sections: (n: number) => `${n} sections`,
    stays: "Nothing else moves",
    moves: (courses: string) => `Moves ${courses}`,
    noTime: "No set class time:",
    empty: hasMouse
      ? "Drag over hours to keep them free"
      : "Hold, then drag over hours to keep them free",
  },
  fr: {
    after10: "Après 10 h",
    fridays: "Vendredis libres",
    preferences: "Préférences",
    previous: "Horaire précédent",
    next: "Horaire suivant",
    position: (at, of) => `${at} sur ${of}`,
    none: "Aucun",
    save: "Enregistrer",
    undo: "Annuler",
    redo: "Rétablir",
    section: (id) => `Section ${id}`,
    sections: (n) => `${n} sections`,
    stays: "Rien d’autre ne bouge",
    moves: (courses) => `Déplace ${courses}`,
    noTime: "Sans horaire fixe :",
    empty: hasMouse
      ? "Glissez sur des heures pour les garder libres"
      : "Maintenez, puis glissez sur des heures pour les garder libres",
  },
});

export function Board() {
  const t = useText(text);
  const language = useLanguage();
  const plan = usePlan();
  const term = useTerm();
  const problem = usePlanner((s) => s.problem);
  const notes = useLeaving(problem ? [problem] : [], () => "problem");
  const pointed = usePointed((s) => s.course);
  const opened = useSide(({ side }) => (side && "code" in side ? side.code : undefined));
  const [week, setWeek] = useState<number | null>(null);
  const { timetable, snapshots, courses, colors, blocked } = plan;

  const slots = useMemo(() => {
    if (!term) return [];
    const facts =
      week === null
        ? undefined
        : termWeeks(term, allMeetings(timetable, snapshots)).find((w) => w.week === week);
    return classSlots(term, timetable, snapshots, facts);
  }, [term, timetable, snapshots, week]);

  const results = usePlanner((s) => s.results?.timetables);
  const hours = useMemo(
    () => (term && results ? results.flatMap((one) => classSlots(term, one, snapshots)) : []),
    [term, results, snapshots],
  );

  if (!term) return null;

  /** The other times of the class being dragged, each with what else it would move. */
  const spots = async ({ course, type, day, start, end }: ClassSlot): Promise<Spot[]> => {
    const places = await planner.places(course, type);
    const now = timetable[course];
    return assignLanes(
      places.flatMap(({ sections: [first, ...others], swap }) => {
        const types = Object.keys(swap.sections)
          .filter((other) => other !== type && now[other] && now[other] !== swap.sections[other])
          .map((other) => classType(language, other).toLowerCase());
        const moves = [...types, ...swap.moves];
        const spot = {
          title: others.length > 0 ? t.sections(others.length + 1) : t.section(first.id),
          note: moves.length > 0 ? t.moves(listOf(language, moves)) : t.stays,
          section: JSON.stringify(first.meetings),
          lane: 0,
          lanes: 1,
          take: () => void planner.take(course, swap, type),
        };
        return (
          first.meetings
            .map((meeting) => ({ ...spot, day: meeting[0], start: meeting[1], end: meeting[2] }))
            // A class put back where it was stays as it is.
            .filter((s) => s.day !== day || s.start !== start || s.end !== end)
        );
      }),
    );
  };

  const untimed = courses.filter(
    (code) => timetable[code] && !slots.some((slot) => slot.course === code),
  );
  return (
    <main className={css.board}>
      <div className={css.head}>
        <h1>
          <TermSelect />
        </h1>
        <History />
        {courses.length > 0 && (
          <>
            <div className={`${css.toggles} wide-only`}>
              <QuickToggles />
            </div>
            <Stepper />
            <SaveButton disabled={problem !== null} />
          </>
        )}
      </div>
      <Weeks term={term} plan={plan} week={week} onChoose={setWeek} />
      <div className={css.week}>
        <Week
          slots={slots}
          colors={colors}
          blocked={blocked}
          faded={problem !== null}
          hours={hours}
          lit={pointed ?? opened}
          onPoint={point}
          actions={{
            open: toggleCourse,
            leave: closeSide,
            spots,
            block: (blocks) => void planner.block(blocks),
          }}
        />
        {courses.length === 0 && blocked.length === 0 && (
          <p className={css.empty}>
            <span>{t.empty}</span>
          </p>
        )}
        {notes.map(({ key, item, leaving }) => (
          <NoFit key={key} problem={item} leaving={leaving} />
        ))}
      </div>
      {untimed.length > 0 && <Untimed codes={untimed} plan={plan} label={t.noTime} />}
    </main>
  );
}

function Untimed({ codes, plan, label }: { codes: string[]; plan: Plan; label: string }) {
  return (
    <p className={css.untimed}>
      <span className="mute">{label}</span>
      {codes.map((code) => (
        <button
          key={code}
          type="button"
          className={`color-${plan.colors[code]}`}
          onClick={() => toggleCourse(code)}
        >
          {code}
        </button>
      ))}
    </p>
  );
}

const TEN = 10 * 60;
const FRIDAY = 4;

export function QuickToggles() {
  const t = useText(text);
  const { earliest, daysOff } = usePlanner((s) => s.preferences);
  const side = useSide((s) => s.side);
  const friday = daysOff.includes(FRIDAY);
  const open = side?.show === "preferences";
  return (
    <>
      <Button
        pressed={earliest === TEN}
        onClick={() => void planner.prefer({ earliest: earliest === TEN ? undefined : TEN })}
      >
        {t.after10}
      </Button>
      <Button
        pressed={friday}
        onClick={() =>
          void planner.prefer({
            daysOff: friday ? daysOff.filter((d) => d !== FRIDAY) : [...daysOff, FRIDAY],
          })
        }
      >
        {t.fridays}
      </Button>
      <IconButton
        icon="tune"
        label={t.preferences}
        aria-expanded={open}
        className={css.tune}
        ref={(button) => takeFocus("preferences", button)}
        onClick={() => (open ? closeSide() : openSide({ show: "preferences" }))}
      />
    </>
  );
}

/**
 * Takes back what was done to the timetable, step by step, or does it again. On a phone it
 * sits in the bar at the top.
 */
function History() {
  const t = useText(text);
  const isPhone = usePhone();
  const canUndo = usePlanner((s) => s.past.length > 0);
  const canRedo = usePlanner((s) => s.future.length > 0);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const { target, metaKey, ctrlKey, altKey, shiftKey } = event;
      const isTyping = target instanceof HTMLInputElement && target.value !== "";
      if (altKey || !(metaKey || ctrlKey) || isTyping) return;
      if (document.querySelector("dialog[open]")) return;
      const key = event.key.toLowerCase();
      if (key === "z") void (shiftKey ? planner.redo() : planner.undo());
      else if (key === "y" && ctrlKey) void planner.redo();
      else return;
      event.preventDefault();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  if (!canUndo && !canRedo) return null;
  const buttons = (
    <div className={css.history}>
      <IconButton
        icon="undo"
        label={t.undo}
        look="quiet"
        disabled={!canUndo}
        onClick={() => void planner.undo()}
      />
      <IconButton
        icon="redo"
        label={t.redo}
        look="quiet"
        disabled={!canRedo}
        onClick={() => void planner.redo()}
      />
    </div>
  );
  const bar = isPhone && document.querySelector("#bar-actions");
  return bar ? createPortal(buttons, bar) : buttons;
}

function Stepper() {
  const t = useText(text);
  const results = usePlanner((s) => s.results);
  const problem = usePlanner((s) => s.problem);
  const at = results?.at ?? 0;
  const count = results?.timetables.length ?? 0;
  return (
    <div className={css.stepper}>
      <IconButton
        icon="left"
        label={t.previous}
        disabled={at === 0}
        onClick={() => planner.show(at - 1)}
      />
      <span role="status">{problem ? t.none : results ? t.position(at + 1, count) : "…"}</span>
      <IconButton
        icon="right"
        label={t.next}
        disabled={at >= count - 1}
        onClick={() => planner.show(at + 1)}
      />
    </div>
  );
}

/** On a phone it sits in the bar at the top. */
function SaveButton({ disabled }: { disabled: boolean }) {
  const t = useText(text);
  const button = (className: string) => (
    <Button
      look="primary"
      disabled={disabled}
      className={className}
      onClick={() => void openOverlay("save")}
    >
      {t.save}
    </Button>
  );
  const bar = document.querySelector("#bar-actions");
  return (
    <>
      {button("wide-only")}
      {bar && createPortal(button(`phone-only ${css.first}`), bar)}
    </>
  );
}
