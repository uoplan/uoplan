/** One of a list, chosen from a list that opens under it, or from the bottom on a phone. */

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent } from "react";
import { fold } from "@uoplan/data/words";
import { useLeaving } from "../app/motion.ts";
import combobox from "./Combobox.module.css";
import { Icon } from "./Icon.tsx";
import css from "./Select.module.css";

interface Props<T> {
  label: string;
  options: readonly (readonly [value: T, name: string])[];
  value: T;
  onChoose: (value: T) => void;
  /**
   * - `field`: with its label above.
   * - `inline`: a link in a line of text.
   * - `title`: looks like the text around it.
   */
  look?: "field" | "inline" | "title";
  disabled?: boolean;
  /** For long lists: a field above the list, and what to say when nothing has that name. */
  search?: { label: string; none: string };
}

/** Time to type the next letter of a name. */
const TYPING = 700;
const hasMouse = matchMedia("(hover: hover)").matches;
const EDGE = 12;
const LOWEST = 180;

const wordsOf = (text: string) => fold(text).match(/[a-z0-9]+/g) ?? [];

/** Those with a word starting with each word typed. */
function matching<T>(options: Props<T>["options"], query: string): Props<T>["options"] {
  const typed = wordsOf(query);
  if (typed.length === 0) return options;
  return options.filter(([, name]) => {
    const words = wordsOf(name);
    return typed.every((part) => words.some((word) => word.startsWith(part)));
  });
}

/** Under the button, or above it when there is more room. */
function placeBy(button: HTMLElement): CSSProperties {
  const box = button.getBoundingClientRect();
  const below = innerHeight - box.bottom - EDGE;
  const above = box.top - EDGE;
  const isAbove = below < LOWEST && above > below;
  return {
    "--left": `${box.left}px`,
    "--width": `${box.width}px`,
    "--top": isAbove ? "auto" : `${box.bottom + 6}px`,
    "--bottom": isAbove ? `${innerHeight - box.top + 6}px` : "auto",
    "--room": `${(isAbove ? above : below) - 6}px`,
  } as CSSProperties;
}

export function Select<T>({
  label,
  options,
  value,
  onChoose,
  look = "field",
  disabled,
  search,
}: Props<T>) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const typed = useRef({ text: "", at: 0 });
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState<CSSProperties>();
  const shown = matching(options, query);
  const chosen = shown.findIndex(([v]) => v === value);
  const [at, setAt] = useState(chosen);
  const lists = useLeaving(open ? [true] : [], String);

  const show = () => {
    setPlace(placeBy(button.current!));
    setQuery("");
    setAt(
      Math.max(
        0,
        options.findIndex(([v]) => v === value),
      ),
    );
    setOpen(true);
    // Not every browser does so on a click. Losing the focus closes the list.
    button.current!.focus();
  };
  const close = () => {
    // The field goes, and the keyboard goes on from the button.
    if (document.activeElement === field.current) button.current?.focus();
    setOpen(false);
  };
  const choose = (index: number) => {
    if (!shown[index]) return;
    close();
    if (index !== chosen) onChoose(shown[index][0]);
  };
  const find = (letter: string, now: number) => {
    const isNew = now - typed.current.at > TYPING;
    const text = (isNew ? "" : typed.current.text) + letter.toLowerCase();
    typed.current = { text, at: now };
    const names = options.map(([, name]) => name.toLowerCase());
    const first = names.findIndex((name) => name.startsWith(text));
    // "CSI, Computer Science" is found by both.
    const found = first < 0 ? names.findIndex((name) => name.includes(` ${text}`)) : first;
    if (found >= 0) setAt(found);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const { key } = event;
    const isTyping = event.target === field.current;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (!open) {
      if (!["ArrowDown", "ArrowUp", "Enter", " "].includes(key)) return;
      show();
    } else if (key === "ArrowDown") setAt(Math.min(shown.length - 1, at + 1));
    else if (key === "ArrowUp") setAt(Math.max(0, at - 1));
    else if (key === "Enter") choose(at);
    else if (key === "Escape") close();
    else if (isTyping) return;
    else if (key === "Home") setAt(0);
    else if (key === "End") setAt(options.length - 1);
    else if (key === " ") choose(at);
    else if (key.length === 1) find(key, event.timeStamp);
    else return;
    event.preventDefault();
    // A panel around it stays open.
    event.stopPropagation();
  };

  useLayoutEffect(() => {
    if (open) document.getElementById(`${id}-${at}`)?.scrollIntoView({ block: "nearest" });
  }, [open, at, id]);
  useEffect(() => {
    // On a phone the keyboard would hide the list that was just opened.
    if (open && hasMouse) field.current?.focus({ preventScroll: true });
  }, [open]);
  useEffect(() => {
    if (!open) return;
    // It stays with its button, and goes when that is out of sight.
    const onMove = () => {
      const { top, bottom } = button.current!.getBoundingClientRect();
      if (bottom < 0 || top > innerHeight) setOpen(false);
      else setPlace(placeBy(button.current!));
    };
    addEventListener("scroll", onMove, true);
    addEventListener("resize", onMove);
    return () => {
      removeEventListener("scroll", onMove, true);
      removeEventListener("resize", onMove);
    };
  }, [open]);

  return (
    <span
      className={css[look]}
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}
    >
      {look === "field" && <span id={`${id}-label`}>{label}</span>}
      <button
        ref={button}
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        aria-activedescendant={open ? `${id}-${at}` : undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
      >
        <span>{options.find(([v]) => v === value)?.[1]}</span>
        <Icon name="down" size={16} />
      </button>
      {lists.map(({ key, leaving }) => (
        // On a phone this is the shade. The keyboard works through the button.
        // oxlint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events
        <div
          key={key}
          // Above everything else, and cut off by nothing.
          ref={(layer) => layer?.showPopover?.()}
          popover="manual"
          className={css.layer}
          style={place}
          data-leaving={leaving || undefined}
          data-search={search ? "" : undefined}
          inert={leaving}
          onMouseDown={(event) => event.target !== field.current && event.preventDefault()}
          onClick={(event) => {
            event.stopPropagation();
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <div className={css.sheet}>
            <div className={`phone-only ${css.name}`} aria-hidden="true">
              {label}
            </div>
            {search && (
              <div className={`${combobox.search} ${css.search}`}>
                <Icon name="search" />
                <input
                  ref={field}
                  type="search"
                  role="combobox"
                  aria-label={search.label}
                  aria-expanded="true"
                  aria-controls={id}
                  aria-activedescendant={shown.length > 0 ? `${id}-${at}` : undefined}
                  placeholder={search.label}
                  autoComplete="off"
                  spellCheck={false}
                  value={query}
                  onKeyDown={onKeyDown}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setAt(0);
                  }}
                />
              </div>
            )}
            <div id={id} role="listbox" aria-label={label} className={css.list}>
              {search && shown.length === 0 && <p className={combobox.none}>{search.none}</p>}
              {shown.map(([option, name], i) => (
                // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus -- the button has the focus
                <div
                  key={String(option)}
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={i === chosen}
                  data-at={i === at || undefined}
                  className={css.option}
                  onPointerMove={() => i !== at && setAt(i)}
                  onClick={() => choose(i)}
                >
                  <span>{name}</span>
                  {i === chosen && <Icon name="check" size={16} />}
                </div>
              ))}
            </div>
          </div>
        </div>
      ))}
    </span>
  );
}
