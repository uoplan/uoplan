/**
 * The week with its classes.
 *
 * Dragging a class shows where its other sections are and lets it be dropped on
 * one. Dragging over free time blocks it. On a touch screen both start with a
 * long press, so that a swipe still scrolls.
 */

import { daysShown, hoursShown, merged } from "@uoplan/planner";
import type { Block, ClassSlot } from "@uoplan/planner";
import { useMemo, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { classType } from "../../app/classTypes.ts";
import { dayName, time } from "../../app/format.ts";
import { useLeaving } from "../../app/motion.ts";
import { useKept } from "../../app/useKept.ts";
import { usePhone } from "../../app/media.ts";
import { say } from "../../app/overlay.ts";
import { patternText, shortPattern } from "../../app/patterns.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Icon } from "../../ui/Icon.tsx";
import { startDrag } from "./drag.ts";
import css from "./Week.module.css";

const text = defineText({
  en: {
    away: "Not this week",
    awayShort: "Not on",
    blocked: "Blocked",
    unblock: (when: string) => `Unblock ${when}`,
    start: "Drag to change the start",
    end: "Drag to change the end",
    label: (what: string, when: string) => `${what}, ${when}`,
    online: "online",
  },
  fr: {
    away: "Pas cette semaine",
    awayShort: "Absent",
    blocked: "Bloqué",
    unblock: (when) => `Débloquer ${when}`,
    start: "Glisser pour changer le début",
    end: "Glisser pour changer la fin",
    label: (what, when) => `${what}, ${when}`,
    online: "en ligne",
  },
});

/** Another place for the class being dragged. */
export interface Spot extends Block {
  /** "Section B00" */
  title: string;
  /** "Nothing else moves" */
  note: string;
  take: () => void;
  /** Spots of the same section, which light up together. */
  section: string;
  /** Side by side with others at the same time, as in `ClassSlot`. */
  lane: number;
  lanes: number;
}

interface Props {
  slots: ClassSlot[];
  colors: Record<string, number>;
  blocked?: Block[];
  /** Absent: the week can only be looked at. */
  actions?: {
    open: (course: string) => void;
    /** A click on the empty week. */
    leave: () => void;
    /** Where else the class could go. */
    spots: (slot: ClassSlot) => Promise<Spot[]>;
    block: (blocked: Block[]) => void;
  };
  faded?: boolean;
  /** Hours to show in any case, so that the week keeps its size from one timetable to the next. */
  hours?: readonly Block[];
  /** The course whose classes stand out: its panel is open, or the pointer is on it. */
  lit?: string;
  onPoint?: (course?: string) => void;
}

interface Drag {
  key: string;
  /** The height of the week when it began. It stays, even if there are more hours to show. */
  height: number;
  /** Where the class was, in pixels, so that it stays under the pointer. */
  from: CSSProperties;
  x: number;
  y: number;
  spots: Spot[];
  over?: string;
}

const STEP = 30;

const keyOfSpot = ({ section, day, start }: Spot) => `${section} ${day} ${start}`;
const keyOfBlock = ({ day, start }: Block) => `${day} ${start}`;
/** The browser starts an element that changes places with its neighbours anew, so none does. */
const inOrder = <T extends { key: string }>(list: T[]) =>
  list.toSorted((a, b) => (a.key < b.key ? -1 : 1));

/** A class keeps its key when its section changes, so that it slides over. */
function withKeys(slots: ClassSlot[], colors: Record<string, number>) {
  const seen = new Map<string, number>();
  return slots.map((slot) => {
    const name = `${slot.course} ${slot.type}`;
    const n = seen.get(name) ?? 0;
    seen.set(name, n + 1);
    return { key: `${name} ${n}`, slot, color: colors[slot.course] ?? 0 };
  });
}

export function Week({
  slots,
  colors,
  blocked = [],
  actions,
  faded,
  hours: always = [],
  lit,
  onPoint,
}: Props) {
  const t = useText(text);
  const language = useLanguage();
  const grid = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [painting, setPainting] = useState<Block | null>(null);
  /** The blocked time that is being dragged, and where it is now. */
  const [held, setHeld] = useState<{ index: number; block: Block } | null>(null);
  /** The block that was just painted, which is there already. */
  const [painted, setPainted] = useState<string>();
  /** Where blocks were before they were dragged: they are not there any more, so nothing fades. */
  const [taken, setTaken] = useState<string[]>([]);
  /** The half hour under the mouse, which a drag would start to block. */
  const [hint, setHint] = useState<Block | null>(null);
  /** The click that ends a drag must not open the class. */
  const dragged = useRef(false);

  const classes = inOrder(
    useLeaving(
      useMemo(() => withKeys(slots, colors), [slots, colors]),
      (one) => one.key,
    ),
  );
  const blocks = inOrder(useLeaving(blocked, keyOfBlock));

  const spots = useLeaving(drag?.spots ?? [], keyOfSpot);

  // A class can also move past the last hour, so more hours may show while it is dragged.
  // One that leaves keeps its day until it is gone.
  const shown = [...classes.map((c) => c.item.slot), ...blocked, ...(drag?.spots ?? [])];
  const days = daysShown(shown);
  const [from, to] = hoursShown([...shown, ...always]);
  // On a phone other hours make the week longer, which must not move a class whose time is the same.
  const isPhone = usePhone();
  const tall = (minutes: number) =>
    isPhone ? `calc(var(--hour) * ${minutes / 60})` : `${(minutes / (to - from)) * 100}%`;
  const place = ({ day, start, end }: Block, lane = 0, lanes = 1): CSSProperties => ({
    left: `${((day + lane / lanes) / days.length) * 100}%`,
    width: `${100 / days.length / lanes}%`,
    top: tall(start - from),
    height: tall(end - start),
  });
  /** The day and time under the pointer. */
  const spotAt = ({ clientX, clientY }: { clientX: number; clientY: number }) => {
    const box = grid.current!.getBoundingClientRect();
    const day = Math.floor(((clientX - box.left) / box.width) * days.length);
    const minute = from + ((clientY - box.top) / box.height) * (to - from);
    return {
      day: Math.max(0, Math.min(days.length - 1, day)),
      minute: Math.max(from, Math.min(to, minute)),
    };
  };

  const dragClass = (slot: ClassSlot) => (event: ReactPointerEvent<HTMLElement>) => {
    if (!actions) return;
    event.stopPropagation();
    dragged.current = false;
    const {
      offsetLeft: left,
      offsetTop: top,
      offsetWidth,
      offsetHeight,
    } = event.currentTarget.parentElement!;
    let spots: Spot[] = [];
    let over: Spot | undefined;
    const find = async () => {
      spots = await actions.spots(slot);
      setDrag((now) => now && { ...now, spots });
    };
    startDrag(event, {
      start: () => {
        dragged.current = true;
        onPoint?.();
        say(null);
        const height = grid.current!.clientHeight;
        const from = { left, top, width: offsetWidth, height: offsetHeight };
        setDrag({ key: slot.key, height, from, x: 0, y: 0, spots });
        void find();
      },
      move: (at, x, y) => {
        // Asks the page, as the days and hours shown may have changed since the start.
        const under = document
          .elementsFromPoint(at.clientX, at.clientY)
          .find((e): e is HTMLElement => e instanceof HTMLElement && "spot" in e.dataset);
        const hit = under && spots.find((s) => s.section === under.dataset.spot);
        over = hit;
        setDrag((now) => now && { ...now, x, y, over: hit?.section });
      },
      end: (dropped) => {
        setDrag(null);
        if (dropped) over?.take();
      },
    });
  };

  /** What a block is part of is there at once. */
  const showPainted = (all: Block[], { day, start }: Block) => {
    const whole = all.find((b) => b.day === day && b.start <= start && start < b.end);
    setPainted(whole && keyOfBlock(whole));
  };

  const paint = (event: ReactPointerEvent) => {
    if (!actions) return;
    setPainted(undefined);
    const first = spotAt(event);
    const base = Math.floor(first.minute / STEP) * STEP;
    let block: Block = { day: first.day, start: base, end: Math.min(to, base + STEP) };
    startDrag(event, {
      click: actions.leave,
      start: () => setPainting(block),
      move: (at) => {
        const { minute } = spotAt(at);
        block = {
          day: first.day,
          start: Math.min(base, Math.floor(minute / STEP) * STEP),
          end: Math.max(base + STEP, Math.ceil(minute / STEP) * STEP),
        };
        setPainting(block);
      },
      end: (dropped) => {
        setPainting(null);
        if (!dropped) return;
        const all = merged([...blocked, block]);
        showPainted(all, block);
        actions.block(all);
      },
    });
  };

  /** Drags a blocked time: all of it, or only where it starts or ends. */
  const dragBlock =
    (index: number, part: "all" | "start" | "end") => (event: ReactPointerEvent) => {
      event.stopPropagation();
      if (!actions) return;
      const before = blocked[index];
      const length = before.end - before.start;
      const first = spotAt(event);
      let block = before;
      dragged.current = false;
      startDrag(event, {
        start: () => {
          dragged.current = true;
          setHint(null);
          setHeld({ index, block });
        },
        move: (at) => {
          const { day, minute } = spotAt(at);
          const snap = (to: number) => Math.round(to / STEP) * STEP;
          if (part === "start") {
            block = { ...before, start: Math.min(before.end - STEP, snap(minute)) };
          } else if (part === "end") {
            block = { ...before, end: Math.max(before.start + STEP, snap(minute)) };
          } else {
            const start = snap(before.start + minute - first.minute);
            const top = Math.max(from, Math.min(to - length, start));
            block = { day, start: top, end: top + length };
          }
          setHeld({ index, block });
        },
        end: (dropped) => {
          setHeld(null);
          const isSame = keyOfBlock(block) === keyOfBlock(before) && block.end === before.end;
          if (!dropped || isSame) return;
          const all = merged(blocked.map((b, i) => (i === index ? block : b)));
          showPainted(all, block);
          setTaken((all) => [...all, keyOfBlock(before)]);
          actions.block(all);
        },
      });
    };

  const hover = (event: ReactPointerEvent) => {
    const isFree =
      actions &&
      event.pointerType === "mouse" &&
      event.buttons === 0 &&
      event.target === grid.current;
    if (!isFree) {
      setHint(null);
      return;
    }
    const { day, minute } = spotAt(event);
    const start = Math.min(to - STEP, Math.floor(minute / STEP) * STEP);
    if (hint?.day !== day || hint.start !== start) setHint({ day, start, end: start + STEP });
  };

  const hours = Array.from({ length: (to - from) / 60 + 1 }, (_, i) => from + i * 60);
  const dragging = drag && slots.find((s) => s.key === drag.key);
  const spotColor = useKept(dragging ? colors[dragging.course] : undefined) ?? 0;

  return (
    <div
      className={css.week}
      style={
        {
          "--days": days.length,
          "--hours": hours.length - 1,
          ...(drag && { "--hour": `${drag.height / (hours.length - 1)}px` }),
        } as CSSProperties
      }
    >
      <div className={css.days} aria-hidden="true">
        {days.map((day) => (
          <span key={day}>{dayName(language, day, "short")}</span>
        ))}
      </div>
      <div className={css.hours} aria-hidden="true">
        {hours.map(
          (hour, i) =>
            i % 2 === 0 && (
              <span
                key={hour}
                data-last={i === hours.length - 1 || undefined}
                style={{ top: tall(hour - from) }}
              >
                {time(hour)}
              </span>
            ),
        )}
      </div>
      <div
        ref={grid}
        data-testid="week"
        className={`${css.grid} ${faded ? css.faded : ""} ${drag ? css.dragging : ""}`}
        data-lit={(lit && !drag && slots.some((s) => s.course === lit)) || undefined}
        onPointerDown={(event) => {
          setHint(null);
          paint(event);
        }}
        onPointerMove={hover}
        onPointerLeave={() => setHint(null)}
        onContextMenu={(event) => {
          // A long press would open it on a touch screen.
          if ((event.nativeEvent as PointerEvent).pointerType !== "mouse") event.preventDefault();
        }}
      >
        {hours.map(
          (hour, i) =>
            i % 2 === 0 && <i key={hour} className={css.line} style={{ top: tall(hour - from) }} />,
        )}
        {hint && (
          <div className={`${css.place} ${css.hint}`} style={place(hint)}>
            <i />
          </div>
        )}
        {blocks.map(({ key, item: block, leaving }) => {
          const i = blocked.indexOf(block);
          if (leaving && taken.includes(key)) return null;
          const isHeld = held !== null && held.index === i;
          const shown = isHeld ? held.block : block;
          const when = `${dayName(language, block.day)} ${time(block.start)}`;
          return (
            <div
              key={key}
              className={css.place}
              style={place(shown)}
              data-still={key === painted || isHeld || undefined}
              data-held={isHeld || undefined}
              data-leaving={leaving || undefined}
              inert={leaving}
            >
              <div
                className={css.blocked}
                data-movable={actions && true}
                onPointerDown={dragBlock(i, "all")}
              >
                <span>
                  {t.blocked}
                  <small>
                    {time(shown.start)}–{time(shown.end)}
                  </small>
                </span>
                {actions && (
                  <>
                    <button
                      type="button"
                      aria-label={t.unblock(when)}
                      title={t.unblock(when)}
                      onClick={() => {
                        // The click that ends a drag, where the button is all of it.
                        if (!dragged.current) {
                          setTaken([]);
                          actions.block(blocked.filter((_, j) => j !== i));
                        }
                        dragged.current = false;
                      }}
                    >
                      <Icon name="close" size={14} />
                    </button>
                    <i data-end="start" title={t.start} onPointerDown={dragBlock(i, "start")} />
                    <i data-end="end" title={t.end} onPointerDown={dragBlock(i, "end")} />
                  </>
                )}
              </div>
            </div>
          );
        })}
        {painting && (
          <div className={css.place} style={place(painting)} data-still>
            <div className={css.blocked}>
              <span>
                {t.blocked}
                <small>
                  {time(painting.start)}–{time(painting.end)}
                </small>
              </span>
            </div>
          </div>
        )}
        {spots.map(({ key, item: spot, leaving }) => (
          <div
            key={key}
            className={css.place}
            data-leaving={leaving || undefined}
            style={place(spot, spot.lane, spot.lanes)}
            data-spot={spot.section}
            data-narrow={spot.lanes > 2 || undefined}
          >
            <div
              className={`${css.spot} color-${spotColor}`}
              data-over={drag?.over === spot.section || undefined}
            >
              <b>{spot.title}</b>
              <span>{spot.note}</span>
            </div>
          </div>
        ))}
        {classes.map(({ key, item: { slot, color }, leaving }) => {
          const isDragged = slot.key === drag?.key;
          const type = classType(language, slot.type);
          const often = patternText(language, slot.pattern);
          const note = slot.held ? often : t.away;
          const line = slot.held ? [type, often].filter(Boolean).join(", ") : t.away;
          const when = `${dayName(language, slot.day)} ${time(slot.start)}–${time(slot.end)}`;
          const isSibling = dragging?.course === slot.course && !isDragged;
          const style: CSSProperties = isDragged
            ? { ...drag.from, transform: `translate(${drag.x}px, ${drag.y}px) rotate(1.5deg)` }
            : place(slot, slot.lane, slot.lanes);
          return (
            <div
              key={key}
              className={css.place}
              data-leaving={leaving || undefined}
              inert={leaving}
              data-narrow={slot.lanes > 1 || undefined}
              data-lit={slot.course === lit || undefined}
              data-dragged={isDragged || undefined}
              data-sibling={isSibling || undefined}
              data-moving={(isSibling && dragging.type === slot.type) || undefined}
              style={style}
            >
              <button
                type="button"
                disabled={!actions}
                aria-label={t.label([slot.course, type, note].filter(Boolean).join(", "), when)}
                title={`${when}${slot.online ? `, ${t.online}` : ""}`}
                className={slot.held ? `${css.class} color-${color}` : `${css.class} ${css.away}`}
                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse" && !drag) onPoint?.(slot.course);
                }}
                onPointerLeave={() => onPoint?.()}
                onPointerDown={dragClass(slot)}
                onClick={(event) => {
                  event.stopPropagation();
                  if (!dragged.current) actions?.open(slot.course);
                  dragged.current = false;
                }}
              >
                <b>{slot.course}</b>
                <span className="wide-only">{line}</span>
                <span className="phone-only">
                  {slot.held ? shortPattern(language, slot.pattern) : t.awayShort}
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
