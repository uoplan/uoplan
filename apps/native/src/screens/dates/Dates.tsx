import { termName } from "@site/app/format";
import { currentTerm, entriesOf, isOver, openTerms } from "@site/pages/dates/entries";
import type { DatesFile } from "@uoplan/data/schema";
import { useState } from "react";
import { Platform, ScrollView, StyleSheet, View } from "react-native";
import { Screen } from "../../frame/Screen";
import { school, useLoaded } from "../../state/data";
import { openAddress } from "../../state/links";
import { schoolDay } from "../../state/schoolTime";
import { defineText, useLanguage, useText } from "../../state/text";
import { useColors } from "../../state/theme";
import { Button } from "../../ui/Button";
import { Card } from "../../ui/Card";
import { Failed } from "../../ui/Failed";
import { Link } from "../../ui/Link";
import { Skeleton } from "../../ui/Skeleton";
import { Heading, Words } from "../../ui/Words";
import { DateRow } from "./DateRow";
import { KeepDates } from "./KeepDates";

const text = defineText({
  en: {
    title: "Important dates",
    undated: "Other dates",
    past: "Already passed",
    none: "No dates are published yet.",
    check: "Always check with the university",
    why: "Dates can change, and some depend on your program.",
    official: "Open the official dates",
    words: {
      begin: "Classes begin",
      end: "Last day of classes",
      makeup: "Classes follow another day’s schedule",
    },
  },
  fr: {
    title: "Dates importantes",
    undated: "Autres dates",
    past: "Déjà passées",
    none: "Aucune date n’est encore publiée.",
    check: "Vérifiez toujours auprès de l’université",
    why: "Les dates peuvent changer, et certaines dépendent de votre programme.",
    official: "Voir les dates officielles",
    words: {
      begin: "Début des cours",
      end: "Dernier jour des cours",
      makeup: "Les cours suivent l’horaire d’un autre jour",
    },
  },
});

export function Dates() {
  const t = useText(text);
  const language = useLanguage();
  const {
    value: file,
    failed,
    retry,
  } = useLoaded(`dates ${language}`, (data) => data.dates(language === "fr"));
  return (
    <Screen back>
      <Heading level={1}>{t.title}</Heading>
      {file && <Terms file={file} />}
      {file === null && <Words>{t.none}</Words>}
      {failed && <Failed retry={retry} />}
      {file === undefined && !failed && <Skeleton height={600} />}
    </Screen>
  );
}

const keyOf = (term: DatesFile["terms"][number]) => `${term.year} ${term.season}`;

function Terms({ file }: { file: DatesFile }) {
  const t = useText(text);
  const language = useLanguage();
  const { line } = useColors();
  const day = schoolDay();
  const terms = openTerms(file, day);
  const first = currentTerm(terms, day) ?? terms[terms.length - 1];
  const [chosen, setChosen] = useState(first && keyOf(first));
  const term = terms.find((one) => keyOf(one) === chosen) ?? first;

  const entries = entriesOf(term?.dates ?? [], t.words);
  const coming = entries.filter((entry) => entry.from && !isOver(entry, day));
  const past = entries.filter((entry) => entry.from && isOver(entry, day));
  const undated = entries.filter((entry) => !entry.from);
  const next = coming.find((entry) => entry.from && entry.from >= day);
  const lists = [
    ["", coming],
    [t.undated, undated],
    [t.past, past],
  ] as const;
  return (
    <>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -14 }}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 14 }}
      >
        {terms.map((one) => (
          <Button
            key={keyOf(one)}
            title={termName(language, one)}
            pressed={one === term}
            onPress={() => setChosen(keyOf(one))}
          />
        ))}
      </ScrollView>
      {Platform.OS !== "web" && term && (
        <KeepDates
          name={termName(language, term)}
          coming={coming}
          all={terms.flatMap((one) => entriesOf(one.dates, t.words))}
        />
      )}
      {lists.map(
        ([title, list]) =>
          list.length > 0 && (
            <Card key={title} style={styles.list}>
              {title !== "" && <Heading style={styles.title}>{title}</Heading>}
              {list.map((entry, i) => {
                // The next one has a background of its own, so no line beside it.
                const hasLine = i > 0 && entry !== next && list[i - 1] !== next;
                return (
                  <View key={entry.id}>
                    <View style={[styles.line, hasLine && { backgroundColor: line }]} />
                    <DateRow entry={entry} day={day} next={entry === next} />
                  </View>
                );
              })}
            </Card>
          ),
      )}
      <Card>
        <Heading>{t.check}</Heading>
        <Words mute>{t.why}</Words>
        <Link onPress={() => openAddress(school.datesUrl)}>{t.official}</Link>
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  list: { gap: 0, padding: 6 },
  title: { padding: 12 },
  line: { height: 1, marginHorizontal: 12 },
});
