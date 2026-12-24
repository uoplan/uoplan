import { allMeetings, assignLanes, classSlots, swapTo, termWeeks } from "@uoplan/planner";
import type { ClassSlot, Plan } from "@uoplan/planner";
import { useMemo, useState } from "react";
import { useLeaving } from "../../app/motion.ts";
import { createPortal } from "react-dom";
import { openOverlay } from "../../app/overlay.ts";
import { hasMouse } from "../../app/media.ts";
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

  /** The other sections of the class being dragged, each with what it would move. */
  const spots = async ({ course, type }: ClassSlot): Promise<Spot[]> => {
    const swaps = await planner.swaps(course);
    const now = timetable[course];
    const byTimes = new Map<string, Spot[]>();
    for (const section of snapshots[course].sections) {
      if (section.type !== type || section.id === now[type]) continue;
      const swap = swapTo(swaps, now, type, section.id);
      if (!swap) continue;
      const times = JSON.stringify(section.meetings);
      const same = byTimes.get(times);
      if (same) {
        // Several sections at the same time make one spot.
        const count = Number(same[0].section) + 1;
        for (const spot of same)
          Object.assign(spot, { section: String(count), title: t.sections(count) });
        continue;
      }
      const note = swap.moves.length > 0 ? t.moves(listOf(language, swap.moves)) : t.stays;
      byTimes.set(
        times,
        section.meetings.map(([day, start, end]) => ({
          day,
          start,
          end,
          title: t.section(section.id),
          note,
          section: "1",
          lane: 0,
          lanes: 1,
          take: () => void planner.take(course, swap),
        })),
      );
    }
    return assignLanes(
      [...byTimes].flatMap(([times, list]) => list.map((spot) => ({ ...spot, section: times }))),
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
