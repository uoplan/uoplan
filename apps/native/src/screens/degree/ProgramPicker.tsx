import { findPrograms, programTitle } from "@site/app/programs";
import { useState } from "react";
import { View } from "react-native";
import { useLoaded } from "../../state/data";
import { defineText, useText } from "../../state/text";
import { Failed } from "../../ui/Failed";
import { Row } from "../../ui/Row";
import { SearchField } from "../../ui/SearchField";
import { Words } from "../../ui/Words";

const text = defineText({
  en: {
    search: "Search programs",
    none: (query: string) => `No program matches “${query}”`,
  },
  fr: {
    search: "Chercher un programme",
    none: (query) => `Aucun programme pour « ${query} »`,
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
}

/** Finds a program by typing part of its name. */
export function ProgramPicker({ year, except, minors = false, autoFocus, onPick }: Props) {
  const t = useText(text);
  const [query, setQuery] = useState("");
  const { value: programs, failed, retry } = usePrograms(year);
  if (failed) return <Failed retry={retry} />;
  const typed = query.trim();
  const others = programs?.filter((p) => !except.includes(p.slug)) ?? [];
  const found = findPrograms(others, query, { minors });
  return (
    <View style={{ gap: 6, width: "100%" }}>
      <SearchField
        placeholder={t.search}
        autoFocus={autoFocus}
        value={query}
        onChangeText={setQuery}
      />
      {found.map((program) => (
        <Row
          key={program.slug}
          title={programTitle(program.title)}
          action="plus"
          onPress={() => {
            onPick(program.slug);
            setQuery("");
          }}
        />
      ))}
      {programs && typed !== "" && found.length === 0 && <Words mute>{t.none(typed)}</Words>}
    </View>
  );
}

export const usePrograms = (year: number) =>
  useLoaded(`programs ${year}`, (data) => data.programs(year));
