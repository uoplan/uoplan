import { useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { hasMouse } from "../app/media.ts";
import { useLeaving } from "../app/motion.ts";
import { useLeave } from "../app/useClickAway.ts";
import { useKept } from "../app/useKept.ts";
import css from "./Combobox.module.css";
import { Icon } from "./Icon.tsx";
import type { IconName } from "./Icon.tsx";

export interface ComboboxOption {
  key: string;
  title: string;
  sub?: string;
  /** More to choose by, at the end of the line. */
  facts?: ReactNode;
  /** Why it cannot be chosen. It is still shown, so that nobody wonders where it went. */
  problem?: string;
}

interface Props {
  /** Also read out as the field's name. */
  placeholder: string;
  query: string;
  onQuery: (query: string) => void;
  options: readonly ComboboxOption[];
  /** Shown when there are no options. */
  empty: string;
  onPick: (key: string) => void;
  onFocus?: () => void;
  autoFocus?: boolean;
  /** Opens above the field, where a phone has room. */
  above?: boolean;
  /** Shows options before anything is typed, for short lists. */
  openAtOnce?: boolean;
  /** The main thing on its page. */
  large?: boolean;
  /** Takes the place of the magnifying glass. */
  before?: ReactNode;
  /** What picking an option does. */
  icon?: IconName;
  /** Picking goes to another page. Until that is there, the option shows it. */
  leaves?: boolean;
}

/** As wide as a list at least is, with some space beside it. */
const LIST = 360;

/** Puts a field at the top of the screen, so that its list is not under the keyboard. */
const makeRoom = (field: HTMLElement | null) =>
  requestAnimationFrame(() => field?.scrollIntoView({ block: "start", behavior: "smooth" }));

/** A field with a list of matches under it. */
export function Combobox({
  placeholder,
  query,
  onQuery,
  options,
  empty,
  onPick,
  onFocus,
  autoFocus,
  above,
  openAtOnce,
  large,
  before,
  icon = "plus",
  leaves,
}: Props) {
  const id = useId();
  const [chosen, setAt] = useState(0);
  const at = Math.min(chosen, options.length - 1);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string>();
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const onBlur = useLeave(box, open, () => setOpen(false));
  const [toLeft, setToLeft] = useState(false);
  const shown = (open || picked !== undefined) && (openAtOnce || query.trim() !== "");

  const lists = useLeaving(shown ? [true] : [], String);
  // What was in it is still seen while it goes.
  const listed = useKept(shown ? options : undefined) ?? options;

  const pick = (option: ComboboxOption | undefined) => {
    if (!option || option.problem) return;
    onPick(option.key);
    if (leaves) {
      setPicked(option.key);
      return;
    }
    onQuery("");
    if (openAtOnce) setOpen(false);
    input.current?.focus();
  };
  const move = (to: number) => {
    const next = Math.max(0, Math.min(options.length - 1, to));
    setAt(next);
    document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: "nearest" });
  };
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown") move(at + 1);
    else if (event.key === "ArrowUp") move(at - 1);
    else if (event.key === "Enter") pick(options[at]);
    else if (event.key === "Escape" && query) onQuery("");
    else return;
    event.preventDefault();
  };
  return (
    <div
      ref={box}
      className={css.search}
      data-large={large || undefined}
      data-before={before !== undefined || undefined}
      onBlur={onBlur}
    >
      {before ?? <Icon name="search" size={large ? 24 : undefined} />}
      <input
        ref={input}
        type="search"
        // A search field without a `list` is no combobox by itself.
        // oxlint-disable-next-line jsx-a11y/no-redundant-roles
        role="combobox"
        aria-expanded={shown}
        aria-controls={id}
        aria-activedescendant={shown && options[at] ? `${id}-${at}` : undefined}
        aria-label={placeholder}
        placeholder={placeholder}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        // oxlint-disable-next-line jsx-a11y/no-autofocus -- only on the empty start page
        autoFocus={autoFocus}
        value={query}
        onChange={(event) => {
          onQuery(event.target.value);
          setAt(0);
          setPicked(undefined);
          setOpen(true);
          if (!shown && !above && !hasMouse) makeRoom(box.current);
        }}
        onClick={() => setOpen(true)}
        onFocus={() => {
          // In a narrow column the list is wider than the field.
          setToLeft((box.current?.getBoundingClientRect().left ?? 0) + LIST > innerWidth);
          if (!above && !hasMouse) makeRoom(box.current);
          setOpen(true);
          onFocus?.();
        }}
        onKeyDown={onKeyDown}
      />
      {lists.map(({ key, leaving }) => (
        // oxlint-disable-next-line jsx-a11y/interactive-supports-focus -- the field keeps it
        <div
          key={key}
          id={id}
          data-leaving={leaving || undefined}
          inert={leaving}
          role="listbox"
          // Not `pointerdown`: on an iPhone the focus would still move.
          onMouseDown={(event) => event.preventDefault()}
          className={`${css.list} ${above ? css.above : ""} ${toLeft ? css.toLeft : ""}`}
        >
          {listed.map((option, i) => (
            // The keyboard works through the field.
            // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus
            <div
              key={option.key}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === at}
              aria-disabled={option.problem !== undefined}
              aria-busy={option.key === picked || undefined}
              className={css.option}
              onPointerEnter={() => setAt(i)}
              onClick={() => pick(option)}
            >
              <span className="grow">
                <b>{option.title}</b>
                {option.sub && <span>{option.sub}</span>}
                {option.problem && <span>{option.problem}</span>}
              </span>
              {option.facts}
              {!option.problem && <Icon name={icon} />}
            </div>
          ))}
          {listed.length === 0 && <p className={css.none}>{empty}</p>}
        </div>
      ))}
    </div>
  );
}
