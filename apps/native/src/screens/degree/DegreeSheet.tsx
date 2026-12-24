import { schoolYear } from "@site/app/termKeys";
import type { FromTranscript } from "@site/app/transcript";
import type { Degree } from "@uoplan/planner";
import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { track } from "../../state/analytics";
import { school, useData, useLoaded } from "../../state/data";
import { closeSheet } from "../../state/overlay";
import { planner } from "../../state/planner";
import { defineText, useText } from "../../state/text";
import { Button } from "../../ui/Button";
import { Choice } from "../../ui/Choice";
import { CourseSearch } from "../../ui/CourseSearch";
import { Failed } from "../../ui/Failed";
import { Sheet } from "../../ui/Sheet";
import { Heading } from "../../ui/Words";
import { CourseTags } from "./CourseTags";
import { ChosenProgram, ProgramPicker } from "./ProgramPicker";
import { TranscriptButton } from "./TranscriptButton";

const text = defineText({
  en: {
    title: "What are you studying?",
    sub: "We’ll suggest courses you still need.",
    or: "Or choose your program",
    program: "Program",
    year: "Year you started",
    earlier: "Earlier years",
    minor: "Add a minor",
    immersion: "French immersion",
    passed: "Courses I passed",
    addPassed: "Add a passed course",
    show: "Show what I need",
    save: "Save",
    remove: "Remove my degree",
    confirm: "Remove it, with your passed and planned courses",
  },
  fr: {
    title: "Qu’étudiez-vous ?",
    sub: "Nous suggérerons les cours qu’il vous reste.",
    or: "Ou choisissez votre programme",
    program: "Programme",
    year: "Année où vous avez commencé",
    earlier: "Années précédentes",
    minor: "Ajouter une mineure",
    immersion: "Immersion en français",
    passed: "Cours réussis",
    addPassed: "Ajouter un cours réussi",
    show: "Voir ce qu’il me reste",
    save: "Enregistrer",
    remove: "Retirer mon programme",
    confirm: "Retirer, avec vos cours réussis et prévus",
  },
});

const newDegree = (): Degree => ({
  programs: [],
  year: schoolYear(new Date()),
  passed: [],
  later: {},
  assigned: {},
  immersion: false,
});

/** What the student said stays, except where the transcript knows better. */
function withTranscript(degree: Degree, { year, programs, passed, later }: FromTranscript): Degree {
  const kept = degree.passed.filter((c) => !passed.some((other) => other.code === c.code));
  return {
    ...degree,
    passed: [...passed, ...kept],
    later: { ...degree.later, ...later },
    year: year ?? degree.year,
    programs: programs.length > 0 ? programs : degree.programs,
  };
}

export function DegreeSheet() {
  const t = useText(text);
  const router = useRouter();
  const [saved] = useState(() => planner.store.getState().degree);
  const [degree, setDegree] = useState(saved ?? newDegree);
  const [addsMinor, setAddsMinor] = useState(false);
  const [showsPassed, setShowsPassed] = useState(degree.passed.length > 0);
  const [removing, setRemoving] = useState(false);
  const { programs, passed, year, immersion } = degree;
  const {
    value: all,
    failed,
    retry,
  } = useLoaded(`programs ${year}`, (data) => data.programs(year));
  const change = (changes: Partial<Degree>) => setDegree((now) => ({ ...now, ...changes }));

  const save = () => {
    const isSame = saved?.programs.join() === programs.join();
    // Requirements chosen for courses belong to the program they were chosen in.
    planner.setDegree(isSame ? degree : { ...degree, assigned: {} });
    if (!isSame) track("degree_set");
    closeSheet();
    if (!saved) router.navigate("/degree");
  };
  const remove = () => {
    if (!removing) return setRemoving(true);
    planner.setDegree(null);
    closeSheet();
  };
  return (
    <Sheet tall title={t.title} sub={t.sub}>
      {school.has.transcripts && (
        <TranscriptButton
          onRead={(found) => {
            setDegree((now) => withTranscript(now, found));
            setShowsPassed(true);
          }}
        />
      )}
      <View style={styles.part}>
        <Heading level={3}>{school.has.transcripts ? t.or : t.program}</Heading>
        {failed && <Failed retry={retry} />}
        {programs.map((slug) => (
          <ChosenProgram
            key={slug}
            slug={slug}
            program={all?.find((p) => p.slug === slug)}
            isLoading={!all}
            onRemove={() => change({ programs: programs.filter((s) => s !== slug) })}
          />
        ))}
        {(programs.length === 0 || addsMinor) && (
          <ProgramPicker
            key={programs.length}
            programs={all?.filter((p) => !programs.includes(p.slug))}
            minors={programs.length > 0}
            autoFocus={addsMinor}
            onPick={({ slug }) => {
              change({ programs: [...programs, slug] });
              setAddsMinor(false);
            }}
          />
        )}
      </View>
      <YearChoice year={year} onChoose={(chosen) => change({ year: chosen })} />
      <View style={styles.row}>
        {programs.length > 0 && !addsMinor && (
          <Button icon="plus" title={t.minor} onPress={() => setAddsMinor(true)} />
        )}
        {school.has.immersion && (
          <Button
            icon={immersion ? "check" : "plus"}
            pressed={immersion}
            title={t.immersion}
            onPress={() => change({ immersion: !immersion })}
          />
        )}
        {!showsPassed && (
          <Button icon="plus" title={t.passed} onPress={() => setShowsPassed(true)} />
        )}
      </View>
      {showsPassed && (
        <View style={styles.part}>
          <Heading level={3}>{t.passed}</Heading>
          <CourseTags
            codes={passed.map((c) => c.code)}
            onRemove={(at) => change({ passed: passed.filter((_, i) => i !== at) })}
          />
          <CourseSearch
            anyTerm
            placeholder={t.addPassed}
            except={passed.map((c) => c.code)}
            onPick={({ code }) => change({ passed: [...passed, { code }] })}
          />
        </View>
      )}
      <Button
        look="primary"
        title={saved ? t.save : t.show}
        disabled={programs.length === 0}
        onPress={save}
      />
      {saved && <Button look="quiet" title={removing ? t.confirm : t.remove} onPress={remove} />}
    </Sheet>
  );
}

const RECENT = 4;

/** The catalogue years, of which the last few show at first. */
function YearChoice({ year, onChoose }: { year: number; onChoose: (year: number) => void }) {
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
        onChoose={onChoose}
      />
      {shown.length < years.length && (
        <Button look="quiet" title={t.earlier} onPress={() => setShowsAll(true)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  part: { gap: 8 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
