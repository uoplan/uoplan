import { useState } from "react";
import { useLoaded } from "../../app/data.ts";
import { Failed } from "../../app/Failed.tsx";
import { alongside } from "../../app/motion.ts";
import { findPrograms, programTitle } from "../../app/programs.ts";
import { defineText, useText } from "../../app/text.ts";
import { Combobox } from "../../ui/Combobox.tsx";

const text = defineText({
  en: {
    search: "Search programs, like “computer science”",
    none: (query: string) => `No program matches “${query}”`,
    loading: "Loading programs",
  },
  fr: {
    search: "Chercher un programme, comme « informatique »",
    none: (query) => `Aucun programme pour « ${query} »`,
    loading: "Chargement des programmes",
  },
});

interface Props {
  /** Of the catalogue to choose from. */
  year: number;
  /** Already chosen, so not offered again. */
  except: readonly string[];
  /** Whether minors are what is most likely looked for. */
  minors?: boolean;
  autoFocus?: boolean;
  onPick: (slug: string) => void;
  /** Escape or a click elsewhere, with nothing typed. */
  onLeave?: () => void;
}

/** Finds a program by typing part of its name. */
export function ProgramPicker({ year, except, minors = false, autoFocus, onPick, onLeave }: Props) {
  const t = useText(text);
  const [query, setQuery] = useState("");
  const { value, failed, retry } = usePrograms(year);
  if (failed) return <Failed small retry={retry} />;
  const others = value?.filter((p) => !except.includes(p.slug)) ?? [];
  const picker = (
    <Combobox
      placeholder={t.search}
      query={query}
      // What was chosen stays on the page until its transition begins.
      onQuery={(next) => (next ? setQuery(next) : alongside(() => setQuery("")))}
      options={findPrograms(others, query, { minors }).map(({ slug, title }) => ({
        key: slug,
        title: programTitle(title),
      }))}
      empty={value ? t.none(query.trim()) : t.loading}
      autoFocus={autoFocus}
      onPick={onPick}
    />
  );
  if (!onLeave) return picker;
  return (
    <div
      role="presentation"
      onKeyDown={(event) => event.key === "Escape" && query === "" && onLeave()}
      onBlur={() => query === "" && onLeave()}
    >
      {picker}
    </div>
  );
}

export const usePrograms = (year: number) =>
  useLoaded(`programs ${year}`, (data) => data.programs(year));
