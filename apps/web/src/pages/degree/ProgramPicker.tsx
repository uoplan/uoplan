import type { ProgramSummary } from "@uoplan/data/schema";
import { useState } from "react";
import { findPrograms, programTitle } from "../../app/programs.ts";
import { defineText, useText } from "../../app/text.ts";
import { IconButton } from "../../ui/Button.tsx";
import { Icon } from "../../ui/Icon.tsx";
import css from "./DegreeDialog.module.css";

const text = defineText({
  en: {
    none: (query: string) => `No program matches “${query}”`,
    remove: (title: string) => `Remove ${title}`,
    gone: "Not in the catalogue of this year",
  },
  fr: {
    none: (query) => `Aucun programme pour « ${query} »`,
    remove: (title) => `Retirer ${title}`,
    gone: "Pas dans l’annuaire de cette année",
  },
});

interface Props {
  label: string;
  placeholder: string;
  /** Of the catalogue year; `undefined` while loading. */
  programs: readonly ProgramSummary[] | undefined;
  minors: boolean;
  autoFocus?: boolean;
  onPick: (program: ProgramSummary) => void;
}

/** Finds a program by typing part of its name. */
export function ProgramPicker({ label, placeholder, programs, minors, autoFocus, onPick }: Props) {
  const t = useText(text);
  const [query, setQuery] = useState("");
  const found = findPrograms(programs ?? [], query, { minors });
  const pick = (program: ProgramSummary) => {
    onPick(program);
    setQuery("");
  };
  return (
    <form
      className={css.picker}
      onSubmit={(event) => {
        event.preventDefault();
        if (found[0]) pick(found[0]);
      }}
    >
      <Icon name="search" />
      <input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        // oxlint-disable-next-line jsx-a11y/no-autofocus -- opened by asking for it
        autoFocus={autoFocus}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {found.length > 0 && (
        <ul className={css.found}>
          {found.map((program) => (
            <li key={program.slug}>
              <button type="button" onClick={() => pick(program)}>
                {programTitle(program.title)}
              </button>
            </li>
          ))}
        </ul>
      )}
      {programs && query.trim() && found.length === 0 && (
        <p role="status" className="mute">
          {t.none(query.trim())}
        </p>
      )}
    </form>
  );
}

interface ChosenProps {
  /** Absent when the catalogue year does not have it. */
  program: ProgramSummary | undefined;
  slug: string;
  isLoading: boolean;
  onRemove: () => void;
}

export function ChosenProgram({ program, slug, isLoading, onRemove }: ChosenProps) {
  const t = useText(text);
  // Slugs are readable enough to recognise a program by.
  const title = program
    ? programTitle(program.title)
    : (slug.split(/[/#]/).at(-1) ?? "").replaceAll(/[-_]+/g, " ");
  return (
    <div className={css.chosen}>
      <span className="grow">
        <b>{title}</b>
        {!program && !isLoading && <span className={css.gone}>{t.gone}</span>}
      </span>
      <IconButton icon="close" size={16} look="quiet" label={t.remove(title)} onClick={onRemove} />
    </div>
  );
}
