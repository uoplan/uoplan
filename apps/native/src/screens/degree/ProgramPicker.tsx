import { findPrograms, programTitle } from "@site/app/programs";
import type { ProgramSummary } from "@uoplan/data/schema";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { defineText, useText } from "../../state/text";
import { useColors } from "../../state/theme";
import { Button } from "../../ui/Button";
import { Row } from "../../ui/Row";
import { SearchField } from "../../ui/SearchField";
import { Words } from "../../ui/Words";

const text = defineText({
  en: {
    search: "Search programs",
    none: (query: string) => `No program matches “${query}”`,
    remove: (title: string) => `Remove ${title}`,
    gone: "Not in the catalogue of this year",
  },
  fr: {
    search: "Chercher un programme",
    none: (query) => `Aucun programme pour « ${query} »`,
    remove: (title) => `Retirer ${title}`,
    gone: "Pas dans l’annuaire de cette année",
  },
});

interface Props {
  /** Of the catalogue year; `undefined` while loading. */
  programs: readonly ProgramSummary[] | undefined;
  minors: boolean;
  autoFocus?: boolean;
  onPick: (program: ProgramSummary) => void;
}

/** Finds a program by typing part of its name. */
export function ProgramPicker({ programs, minors, autoFocus, onPick }: Props) {
  const t = useText(text);
  const [query, setQuery] = useState("");
  const typed = query.trim();
  const found = findPrograms(programs ?? [], query, { minors });
  return (
    <View style={{ gap: 6 }}>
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
          onPress={() => {
            onPick(program);
            setQuery("");
          }}
        />
      ))}
      {programs && typed !== "" && found.length === 0 && <Words mute>{t.none(typed)}</Words>}
    </View>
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
  const { soft } = useColors();
  // Slugs are readable enough to recognise a program by.
  const title = program
    ? programTitle(program.title)
    : (slug.split(/[/#]/).pop() ?? "").replaceAll(/[-_]+/g, " ");
  return (
    <View style={[styles.chosen, { backgroundColor: soft }]}>
      <View style={{ flex: 1 }}>
        <Words weight={600}>{title}</Words>
        {!program && !isLoading && (
          <Words size={14} mute>
            {t.gone}
          </Words>
        )}
      </View>
      <Button iconOnly look="quiet" icon="close" title={t.remove(title)} onPress={onRemove} />
    </View>
  );
}

const styles = StyleSheet.create({
  chosen: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    paddingLeft: 14,
    borderRadius: 12,
  },
});
