import { useRef, useState } from "react";
import type { Priority, Preferences as Values } from "@uoplan/planner";
import { resize } from "../../app/motion.ts";
import { school } from "../../app/data.ts";
import { dayName, time } from "../../app/format.ts";
import { hasMouse } from "../../app/media.ts";
import { planner, usePlan, usePlanner } from "../../app/planner.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Button, IconButton } from "../../ui/Button.tsx";
import { Choice } from "../../ui/Choice.tsx";
import { Select } from "../../ui/Select.tsx";
import { PanelHead } from "./PanelHead.tsx";
import css from "./Preferences.module.css";

const text = defineText({
  en: {
    title: "Preferences",
    sub: "Used every time we arrange your week",
    matters: "What matters most",
    order: "Choose in order. The first counts most.",
    aims: {
      daysOff: "Days off",
      goodBreaks: "Good breaks",
      professors: "Better-rated professors",
      grades: "Higher grades",
    },
    earliest: "Earliest start",
    latest: "Latest finish",
    any: "Any",
    daysOff: "Days off",
    blocked: "Blocked times",
    clear: "Clear all",
    howToBlock: hasMouse
      ? "Drag over any empty part of the week to keep it free."
      : "Hold, then drag over an empty part of the week to keep it free.",
    unblock: "Unblock",
    block: "Block a time",
    day: "Day",
    from: "From",
    to: "To",
    add: "Block",
    language: "Suggest courses in",
    either: "Either",
    where: "Where",
    campus: "Campus",
    online: "Online",
    full: "Full sections",
    hide: "Hide",
    show: "Show",
    never: "Never suggest",
    again: (code: string) => `Suggest ${code} again`,
  },
  fr: {
    title: "Préférences",
    sub: "Utilisées chaque fois que nous organisons votre semaine",
    matters: "Le plus important",
    order: "Choisissez dans l’ordre. Le premier compte le plus.",
    aims: {
      daysOff: "Jours libres",
      goodBreaks: "Bonnes pauses",
      professors: "Professeurs mieux notés",
      grades: "Notes plus élevées",
    },
    earliest: "Début au plus tôt",
    latest: "Fin au plus tard",
    any: "Libre",
    daysOff: "Jours libres",
    blocked: "Plages bloquées",
    clear: "Tout effacer",
    howToBlock: hasMouse
      ? "Glissez sur une partie vide de la semaine pour la garder libre."
      : "Maintenez, puis glissez sur une partie vide de la semaine pour la garder libre.",
    unblock: "Débloquer",
    block: "Bloquer une plage",
    day: "Jour",
    from: "De",
    to: "À",
    add: "Bloquer",
    language: "Suggérer des cours en",
    either: "Les deux",
    where: "Lieu",
    campus: "Campus",
    online: "En ligne",
    full: "Sections complètes",
    hide: "Cacher",
    show: "Montrer",
    never: "Ne jamais suggérer",
    again: (code) => `Suggérer ${code} de nouveau`,
  },
});

const PRIORITIES: Priority[] = ["daysOff", "goodBreaks", "professors", "grades"];

/** From 8:00 to 22:00. */
const HALF_HOURS = Array.from({ length: 29 }, (_, i) => 8 * 60 + i * 30);

/** Takes a value out of the list, or adds it at the end. */
const flip = <T,>(list: readonly T[], value: T): T[] =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

export function Preferences() {
  const t = useText(text);
  const language = useLanguage();
  const values = usePlanner((s) => s.preferences);
  const { priorities, earliest, latest, daysOff, place, includeFull, never } = values;
  const set = (changes: Partial<Values>) => void planner.prefer(changes);
  const clock = (minutes: number[]) =>
    [[undefined, t.any], ...minutes.map((m) => [m, time(m)] as const)] as const;
  const aims = PRIORITIES.filter((p) => p !== "grades" || school.has.grades);
  return (
    <>
      <PanelHead title={t.title} sub={t.sub} />
      <fieldset className={css.aims}>
        <legend>{t.matters}</legend>
        {aims.map((aim) => {
          const at = priorities.indexOf(aim);
          return (
            <button
              key={aim}
              type="button"
              aria-pressed={at >= 0}
              onClick={() => set({ priorities: flip(priorities, aim) })}
            >
              {at >= 0 && `${at + 1}. `}
              {t.aims[aim]}
            </button>
          );
        })}
        <p className="mute small">{t.order}</p>
      </fieldset>
      <Choice
        label={t.earliest}
        options={clock([540, 600, 690])}
        value={earliest}
        onChoose={(chosen) => set({ earliest: chosen })}
      />
      <Choice
        label={t.latest}
        options={clock([870, 960, 1050])}
        value={latest}
        onChoose={(chosen) => set({ latest: chosen })}
      />
      <Choice
        label={t.daysOff}
        options={[0, 1, 2, 3, 4].map((d) => [d, dayName(language, d, "short")] as const)}
        value={daysOff}
        onChoose={(day) => set({ daysOff: flip(daysOff, day) })}
      />
      <BlockedTimes />
      <Choice
        label={t.where}
        options={[
          [undefined, t.either],
          ["campus", t.campus],
          ["online", t.online],
        ]}
        value={place}
        onChoose={(chosen) => set({ place: chosen })}
      />
      <Choice
        label={t.full}
        options={[
          [false, t.hide],
          [true, t.show],
        ]}
        value={includeFull}
        onChoose={(chosen) => set({ includeFull: chosen })}
      />
      {school.has.languageTwins && (
        <Choice
          label={t.language}
          options={[
            [undefined, t.either],
            ["en", "English"],
            ["fr", "Français"],
          ]}
          value={values.language}
          onChoose={(chosen) => set({ language: chosen })}
        />
      )}
      {never.length > 0 && (
        <div>
          <h3>{t.never}</h3>
          {never.map((code) => (
            <div key={code} className={css.item}>
              {code}
              <IconButton
                look="quiet"
                icon="close"
                size={16}
                label={t.again(code)}
                onClick={() => set({ never: flip(never, code) })}
              />
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function BlockedTimes() {
  const t = useText(text);
  const language = useLanguage();
  const { blocked } = usePlan();
  const [adding, setAdding] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  /** The parts below make room as it grows. */
  const alter = (act: () => void) => () => resize(box.current, act);
  const [{ day, start, end }, setBlock] = useState({ day: 0, start: 12 * 60, end: 13 * 60 });
  const add = alter(() => {
    void planner.block([...blocked, { day, start, end }]);
    setAdding(false);
  });
  return (
    <div ref={box} className={css.blocked}>
      <div className={css.title}>
        <h3>{t.blocked}</h3>
        {blocked.length > 0 && (
          <button type="button" onClick={alter(() => void planner.block([]))}>
            {t.clear}
          </button>
        )}
      </div>
      {blocked.length === 0 && <p className="mute small">{t.howToBlock}</p>}
      {blocked.map((block, i) => (
        // oxlint-disable-next-line react/no-array-index-key -- blocks have no identity
        <div key={i} className={css.item}>
          {dayName(language, block.day)}, {time(block.start)}–{time(block.end)}
          <IconButton
            look="quiet"
            icon="close"
            size={16}
            label={t.unblock}
            onClick={alter(() => void planner.block(blocked.filter((_, j) => j !== i)))}
          />
        </div>
      ))}
      {adding ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            add();
          }}
          className={css.form}
        >
          <Select
            label={t.day}
            value={day}
            options={[0, 1, 2, 3, 4].map((d) => [d, dayName(language, d)])}
            onChoose={(chosen) => setBlock({ day: chosen, start, end })}
          />
          <Select
            label={t.from}
            value={start}
            options={HALF_HOURS.slice(0, -1).map((m) => [m, time(m)])}
            onChoose={(from) => setBlock({ day, start: from, end: Math.max(end, from + 30) })}
          />
          <Select
            label={t.to}
            value={end}
            options={HALF_HOURS.filter((m) => m > start).map((m) => [m, time(m)])}
            onChoose={(to) => setBlock({ day, start, end: to })}
          />
          <Button type="submit">{t.add}</Button>
        </form>
      ) : (
        <Button icon="plus" onClick={alter(() => setAdding(true))}>
          {t.block}
        </Button>
      )}
    </div>
  );
}
