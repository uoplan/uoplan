/** What the student told us, on the page itself. Every change counts at once. */

import { programTitle } from "@site/app/programs";
import { editDegree } from "@site/pages/degree/useDegree";
import type { Degree } from "@uoplan/planner";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { track } from "../../state/analytics";
import { school, useData } from "../../state/data";
import { planner } from "../../state/planner";
import { defineText, useText } from "../../state/text";
import { useColors } from "../../state/theme";
import { Button } from "../../ui/Button";
import { Card } from "../../ui/Card";
import { Choice } from "../../ui/Choice";
import { CourseSearch } from "../../ui/CourseSearch";
import { Heading, Words } from "../../ui/Words";
import { CourseTags } from "./CourseTags";
import { ProgramPicker, usePrograms } from "./ProgramPicker";
import { TranscriptButton, withTranscript } from "./TranscriptButton";

const text = defineText({
  en: {
    title: "Your degree",
    close: "Close",
    program: "Program",
    change: "Change",
    remove: (title: string) => `Remove ${title}`,
    gone: "Not in the catalogue of this year",
    minor: "Add a minor",
    year: "Year you started",
    earlier: "Earlier years",
    immersion: "French immersion",
    yes: "Yes",
    no: "No",
    passed: "Courses you passed",
    addPassed: "Add a passed course",
    removeAll: "Remove my degree",
    confirm: "Remove it, with your passed and planned courses",
  },
  fr: {
    title: "Votre diplôme",
    close: "Fermer",
    program: "Programme",
    change: "Changer",
    remove: (title) => `Retirer ${title}`,
    gone: "Pas dans l’annuaire de cette année",
    minor: "Ajouter une mineure",
    year: "Année où vous avez commencé",
    earlier: "Années précédentes",
    immersion: "Immersion en français",
    yes: "Oui",
    no: "Non",
    passed: "Cours réussis",
    addPassed: "Ajouter un cours réussi",
    removeAll: "Retirer mon programme",
    confirm: "Retirer, avec vos cours réussis et prévus",
  },
});

const change = (changes: Partial<Degree>) => editDegree((now) => ({ ...now, ...changes }));

/** Requirements chosen for courses belong to the program they were chosen in. */
function setPrograms(programs: string[]): void {
  change({ programs, assigned: {} });
  track("degree_set");
}

export function Settings({ degree, onClose }: { degree: Degree; onClose: () => void }) {
  const t = useText(text);
  const { mute } = useColors();
  const [removing, setRemoving] = useState(false);
  const { passed, year, immersion } = degree;
  return (
    <Card style={{ gap: 20 }}>
      <View style={styles.head}>
        <Heading style={{ flex: 1 }}>{t.title}</Heading>
        <Button iconOnly icon="close" title={t.close} onPress={onClose} />
      </View>
      <Programs degree={degree} />
      <YearChoice year={year} />
      {school.has.immersion && (
        <Choice
          label={t.immersion}
          options={[
            [false, t.no],
            [true, t.yes],
          ]}
          value={immersion}
          onChoose={(on) => change({ immersion: on })}
        />
      )}
      <View style={styles.part}>
        <Heading level={3}>{t.passed}</Heading>
        <CourseSearch
          anyTerm
          placeholder={t.addPassed}
          except={passed.map((c) => c.code)}
          onPick={({ code }) => change({ passed: [...passed, { code }] })}
        />
        <CourseTags
          codes={passed.map((c) => c.code)}
          onRemove={(at) => change({ passed: passed.filter((_, i) => i !== at) })}
        />
        {school.has.transcripts && (
          <TranscriptButton onRead={(found) => editDegree((now) => withTranscript(now, found))} />
        )}
      </View>
      <Button
        look="quiet"
        color={mute}
        title={removing ? t.confirm : t.removeAll}
        onPress={() => (removing ? planner.setDegree(null) : setRemoving(true))}
      />
    </Card>
  );
}

function Programs({ degree: { programs, year } }: { degree: Degree }) {
  const t = useText(text);
  const { soft } = useColors();
  const { value: all } = usePrograms(year);
  /** The position of the program being searched for, which may be a new one. */
  const [searching, setSearching] = useState<number>();
  const picker = (at: number) => (
    <ProgramPicker
      key={at}
      autoFocus
      year={year}
      except={programs}
      minors={at > 0}
      onPick={(slug) => {
        setPrograms([...programs.slice(0, at), slug, ...programs.slice(at + 1)]);
        setSearching(undefined);
      }}
    />
  );
  return (
    <View style={styles.part}>
      <Heading level={3}>{t.program}</Heading>
      {programs.map((slug, at) => {
        if (at === searching) return picker(at);
        const program = all?.find((p) => p.slug === slug);
        // Slugs are readable enough to recognise a program by.
        const title = program
          ? programTitle(program.title)
          : (slug.split(/[/#]/).pop() ?? "").replaceAll(/[-_]+/g, " ");
        return (
          <View key={slug} style={[styles.program, { backgroundColor: soft }]}>
            <View style={{ flex: 1 }}>
              <Words weight={600}>{title}</Words>
              {all && !program && (
                <Words size={14} mute>
                  {t.gone}
                </Words>
              )}
            </View>
            {at === 0 ? (
              <Button look="quiet" title={t.change} onPress={() => setSearching(at)} />
            ) : (
              <Button
                iconOnly
                look="quiet"
                icon="close"
                iconSize={16}
                title={t.remove(title)}
                onPress={() => setPrograms(programs.filter((s) => s !== slug))}
              />
            )}
          </View>
        );
      })}
      {searching === programs.length ? (
        picker(searching)
      ) : (
        <Button
          icon="plus"
          title={t.minor}
          style={{ alignSelf: "flex-start" }}
          onPress={() => setSearching(programs.length)}
        />
      )}
    </View>
  );
}

const RECENT = 4;

/** The catalogue years, of which the last few show at first. */
function YearChoice({ year }: Pick<Degree, "year">) {
  const t = useText(text);
  const [showsAll, setShowsAll] = useState(false);
  const known = useData()?.index.programYears.map((y) => y.year) ?? [];
  const years = [...new Set([...known, year])].sort((a, b) => b - a);
  const isEarlier = !years.slice(0, RECENT).includes(year);
  const shown = showsAll || isEarlier ? years : years.slice(0, RECENT);
  return (
    <View>
      <Choice
        label={t.year}
        columns={RECENT}
        options={shown.map((y) => [y, String(y)] as const)}
        value={year}
        onChoose={(chosen) => change({ year: chosen })}
      />
      {shown.length < years.length && (
        <Button
          look="quiet"
          title={t.earlier}
          style={{ alignSelf: "flex-start", paddingHorizontal: 0 }}
          onPress={() => setShowsAll(true)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center" },
  part: { gap: 8 },
  program: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 54,
    paddingLeft: 14,
    borderRadius: 14,
  },
});
