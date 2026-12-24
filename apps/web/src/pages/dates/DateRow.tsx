import type { IsoDate } from "@uoplan/data/schema";
import { useRef, useState } from "react";
import { resize } from "../../app/motion.ts";
import { date } from "../../app/format.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import type { Language } from "../../app/text.ts";
import { IconButton } from "../../ui/Button.tsx";
import css from "./DateRow.module.css";
import { daysUntil, isOver } from "./entries.ts";
import type { Entry } from "./entries.ts";

const text = defineText({
  en: {
    until: (day: string) => `Until ${day}`,
    now: "Now",
    today: "Today",
    tomorrow: "Tomorrow",
    inDays: (n: number) => `In ${n} days`,
    more: "Show more",
    less: "Show less",
    add: (title: string) => `Add to calendar: ${title}`,
  },
  fr: {
    until: (day) => `Jusqu’au ${day}`,
    now: "En cours",
    today: "Aujourd’hui",
    tomorrow: "Demain",
    inDays: (n) => `Dans ${n} jours`,
    more: "Afficher plus",
    less: "Afficher moins",
    add: (title) => `Ajouter au calendrier : ${title}`,
  },
});

/** Longer explanations than this, in characters, start folded. */
const LONG = 190;

interface Props {
  entry: Entry;
  /** Today. */
  day: IsoDate;
  /** Of the next day on which something happens. */
  next?: boolean;
  /** Says how long that is from now. */
  wait?: boolean;
  /** Absent when it cannot go in a calendar any more. */
  onSave?: () => void;
}

export function DateRow({ entry, day, next, wait, onSave }: Props) {
  const t = useText(text);
  const language = useLanguage();
  const { from, to, title, detail } = entry;
  const until = to && to !== from && t.until(date(language, to, { month: "long", day: "numeric" }));
  const over = from !== undefined && isOver(entry, day);
  const running = !over && from !== undefined && from < day;
  const days = from ? daysUntil(day, from) : 0;
  const left = days === 0 ? t.today : days === 1 ? t.tomorrow : t.inDays(days);
  const weekday = from && date(language, from, { weekday: "long" });
  return (
    <li
      className={`${css.row} ${next ? css.next : running ? css.running : ""} ${over ? css.over : ""}`}
    >
      {from && <Day iso={from} language={language} />}
      <div className={css.what}>
        <b className={css.title}>{title}</b>
        <p>
          <span>{weekday}</span>
          {until && <span>{until}</span>}
          {detail.length <= LONG && detail && <span>{detail}</span>}
        </p>
        {detail.length > LONG && <LongDetail text={detail} />}
      </div>
      {wait ? <b className={css.wait}>{left}</b> : running && <b className={css.wait}>{t.now}</b>}
      {onSave && (
        <IconButton
          icon="calendar"
          look="quiet"
          label={t.add(title)}
          className={css.save}
          onClick={onSave}
        />
      )}
    </li>
  );
}

function LongDetail({ text: detail }: { text: string }) {
  const t = useText(text);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLParagraphElement>(null);
  return (
    <>
      <p ref={ref} className={open ? "" : css.folded}>
        {detail}
      </p>
      <button
        type="button"
        aria-expanded={open}
        className={css.more}
        onClick={() => resize(ref.current, () => setOpen(!open))}
      >
        {open ? t.less : t.more}
      </button>
    </>
  );
}

const Day = ({ iso, language }: { iso: IsoDate; language: Language }) => (
  <time dateTime={iso} className={css.day}>
    <b>{Number(iso.slice(8))}</b>
    <span>{date(language, iso, { month: "short" })}</span>
  </time>
);
