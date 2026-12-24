import { useNavigate } from "@tanstack/react-router";
import type { Degree } from "@uoplan/planner";
import { useState } from "react";
import { track } from "../../app/analytics.ts";
import { loadData, school, useLoaded } from "../../app/data.ts";
import { Failed } from "../../app/Failed.tsx";
import { planner } from "../../app/planner.ts";
import { schoolYear } from "../../app/termKeys.ts";
import { defineText, useText } from "../../app/text.ts";
import { fromTranscript } from "../../app/transcript.ts";
import type { FromTranscript } from "../../app/transcript.ts";
import { Button } from "../../ui/Button.tsx";
import { CourseSearch } from "../../ui/CourseSearch.tsx";
import { Dialog } from "../../ui/Dialog.tsx";
import { FileButton } from "../../ui/FileButton.tsx";
import { CourseTags } from "./CourseTags.tsx";
import css from "./DegreeDialog.module.css";
import { ChosenProgram, ProgramPicker } from "./ProgramPicker.tsx";
import { YearChoice } from "./YearChoice.tsx";

const text = defineText({
  en: {
    title: "What are you studying?",
    sub: "We’ll suggest courses you still need.",
    transcript: "Upload your transcript",
    transcriptSub: "Fills in your program and the courses you passed",
    private: "The PDF is read on your device and never leaves it.",
    reading: "Reading your transcript",
    found: (n: number) => `Found ${n} passed courses. Check your program below.`,
    unreadable: "No courses found in this file. Choose the PDF of your transcript.",
    or: "Or choose your program",
    program: "Program",
    search: "Search programs",
    year: "Year you started",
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
    transcript: "Téléverser votre relevé de notes",
    transcriptSub: "Remplit votre programme et les cours réussis",
    private: "Le PDF est lu sur votre appareil et n’en sort jamais.",
    reading: "Lecture de votre relevé",
    found: (n) => `${n} cours réussis trouvés. Vérifiez votre programme ci-dessous.`,
    unreadable: "Aucun cours trouvé dans ce fichier. Choisissez le PDF de votre relevé de notes.",
    or: "Ou choisissez votre programme",
    program: "Programme",
    search: "Chercher un programme",
    year: "Année où vous avez commencé",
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

export default function DegreeDialog({ onClose }: { onClose: () => void }) {
  const t = useText(text);
  const navigate = useNavigate();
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
  const drop = (slug: string) => change({ programs: programs.filter((s) => s !== slug) });

  const save = () => {
    const isSame = saved?.programs.join() === programs.join();
    // Requirements chosen for courses belong to the program they were chosen in.
    planner.setDegree(isSame ? degree : { ...degree, assigned: {} });
    if (!isSame) track("degree_set");
    if (!saved) void navigate({ to: "/degree" });
    onClose();
  };
  const remove = () => {
    if (!removing) return setRemoving(true);
    planner.setDegree(null);
    onClose();
  };
  return (
    <Dialog title={t.title} sub={t.sub} onClose={onClose}>
      {school.has.transcripts && (
        <TranscriptButton
          onRead={(found) => {
            const { year: started = year, programs: named, ...courses } = found;
            const kept = passed.filter((c) => !found.passed.some((other) => other.code === c.code));
            change({
              ...courses,
              passed: [...found.passed, ...kept],
              later: { ...degree.later, ...found.later },
              year: started,
              programs: named.length > 0 ? named : programs,
            });
            setShowsPassed(true);
          }}
        />
      )}
      <section className={css.part}>
        <h3>{school.has.transcripts ? t.or : t.program}</h3>
        {failed && <Failed retry={retry} />}
        {programs.map((slug) => (
          <ChosenProgram
            key={slug}
            slug={slug}
            program={all?.find((p) => p.slug === slug)}
            isLoading={!all}
            onRemove={() => drop(slug)}
          />
        ))}
        {(programs.length === 0 || addsMinor) && (
          <ProgramPicker
            key={programs.length}
            label={t.search}
            placeholder={t.search}
            programs={all?.filter((p) => !programs.includes(p.slug))}
            minors={programs.length > 0}
            autoFocus={addsMinor}
            onPick={({ slug }) => {
              change({ programs: [...programs, slug] });
              setAddsMinor(false);
            }}
          />
        )}
      </section>
      <YearChoice label={t.year} year={year} onChoose={(chosen) => change({ year: chosen })} />
      <div className="row">
        {programs.length > 0 && !addsMinor && (
          <Button icon="plus" onClick={() => setAddsMinor(true)}>
            {t.minor}
          </Button>
        )}
        {school.has.immersion && (
          <Button
            icon={immersion ? "check" : "plus"}
            pressed={immersion}
            onClick={() => change({ immersion: !immersion })}
          >
            {t.immersion}
          </Button>
        )}
        {!showsPassed && (
          <Button icon="plus" onClick={() => setShowsPassed(true)}>
            {t.passed}
          </Button>
        )}
      </div>
      {showsPassed && (
        <section className={css.part}>
          <h3>{t.passed}</h3>
          <CourseTags
            codes={passed.map((c) => c.code)}
            onRemove={(at) => change({ passed: passed.filter((_, i) => i !== at) })}
          />
          <div className={css.search}>
            <CourseSearch
              anyTerm
              placeholder={t.addPassed}
              except={passed.map((c) => c.code)}
              onPick={({ code }) => change({ passed: [...passed, { code }] })}
            />
          </div>
        </section>
      )}
      <Button look="primary" className={css.save} disabled={programs.length === 0} onClick={save}>
        {saved ? t.save : t.show}
      </Button>
      {saved && (
        <Button look="quiet" onClick={remove}>
          {removing ? t.confirm : t.remove}
        </Button>
      )}
    </Dialog>
  );
}

function TranscriptButton({ onRead }: { onRead: (found: FromTranscript) => void }) {
  const t = useText(text);
  const [status, setStatus] = useState<string>(t.private);
  const read = async (file: File) => {
    setStatus(t.reading);
    try {
      const { readTranscript } = await import("@uoplan/exchange/transcript");
      const transcript = await readTranscript(await file.arrayBuffer());
      const found = await fromTranscript(await loadData(), transcript);
      if (!found) return setStatus(t.unreadable);
      onRead(found);
      track("transcript_imported");
      setStatus(t.found(found.passed.length));
    } catch {
      setStatus(t.unreadable);
    }
  };
  return (
    <div className={css.part}>
      <FileButton accept=".pdf" onChoose={(file) => void read(file)}>
        <span className={css.upload}>
          {t.transcript}
          <span>{t.transcriptSub}</span>
        </span>
      </FileButton>
      <p role="status" className="mute small">
        {status}
      </p>
    </div>
  );
}
