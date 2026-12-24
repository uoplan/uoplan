/** What the student told us, unfolded on the page. Every change counts at once. */

import type { Degree } from "@uoplan/planner";
import { useEffect, useRef, useState } from "react";
import { track } from "../../app/analytics.ts";
import { school } from "../../app/data.ts";
import { animate } from "../../app/motion.ts";
import { planner } from "../../app/planner.ts";
import { programTitle } from "../../app/programs.ts";
import { defineText, useText } from "../../app/text.ts";
import { useKept } from "../../app/useKept.ts";
import { Button, IconButton } from "../../ui/Button.tsx";
import { CourseSearch } from "../../ui/CourseSearch.tsx";
import { Switch } from "../../ui/Switch.tsx";
import { CourseTags } from "./CourseTags.tsx";
import { ProgramPicker, usePrograms } from "./ProgramPicker.tsx";
import css from "./Settings.module.css";
import { Transcript, withTranscript } from "./Transcript.tsx";
import { editDegree } from "./useDegree.ts";
import { YearChoice } from "./YearChoice.tsx";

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
    immersion: "French immersion",
    immersionSub: "Follows the courses you take in French.",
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
    immersion: "Immersion en français",
    immersionSub: "Suit les cours que vous prenez en français.",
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
  const heading = useRef<HTMLHeadingElement>(null);
  const [removing, setRemoving] = useState(false);
  const { passed, year, immersion } = degree;
  // Whoever uses the keyboard goes on from here.
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return (
    <section className={`card ${css.settings}`} aria-label={t.title}>
      <header className={css.head}>
        <h2 ref={heading} tabIndex={-1} className="grow">
          {t.title}
        </h2>
        <IconButton icon="close" label={t.close} onClick={onClose} />
      </header>
      <div className={css.part}>
        <Programs degree={degree} />
        <YearChoice label={t.year} year={year} onChoose={(chosen) => change({ year: chosen })} />
        {school.has.immersion && (
          <Switch label={t.immersion} on={immersion} onChange={(on) => change({ immersion: on })}>
            {t.immersionSub}
          </Switch>
        )}
      </div>
      <div className={css.part}>
        <h3>{t.passed}</h3>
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
          <Transcript onRead={(found) => editDegree((now) => withTranscript(now, found))} />
        )}
      </div>
      <Button
        look="quiet"
        className={css.remove}
        onClick={() =>
          removing ? animate("swap", () => planner.setDegree(null)) : setRemoving(true)
        }
      >
        {removing ? t.confirm : t.removeAll}
      </Button>
    </section>
  );
}

function Programs({ degree: { programs, year } }: { degree: Degree }) {
  const t = useText(text);
  const all = useKept(usePrograms(year).value);
  /** The position of the program being searched for, which may be a new one. */
  const [searching, setSearching] = useState<number>();
  const pick = (slug: string) => {
    setPrograms(programs.toSpliced(searching ?? 0, 1, slug));
    setSearching(undefined);
  };
  const picker = (at: number) => (
    <ProgramPicker
      key={at}
      autoFocus
      year={year}
      except={programs}
      minors={at > 0}
      onPick={pick}
      onLeave={() => setSearching(undefined)}
    />
  );
  return (
    <div className={css.programs}>
      <h3>{t.program}</h3>
      {programs.map((slug, at) => {
        if (at === searching) return picker(at);
        const program = all?.find((p) => p.slug === slug);
        // Slugs are readable enough to recognise a program by.
        const title = program
          ? programTitle(program.title)
          : (slug.split(/[/#]/).at(-1) ?? "").replaceAll(/[-_]+/g, " ");
        return (
          <div key={slug} className={css.program}>
            <span className="grow">
              <b>{title}</b>
              {all && !program && <span className="mute">{t.gone}</span>}
            </span>
            {at === 0 ? (
              <Button look="quiet" onClick={() => setSearching(at)}>
                {t.change}
              </Button>
            ) : (
              <IconButton
                icon="close"
                size={16}
                look="quiet"
                label={t.remove(title)}
                onClick={() => setPrograms(programs.filter((s) => s !== slug))}
              />
            )}
          </div>
        );
      })}
      {searching === programs.length ? (
        picker(searching)
      ) : (
        <Button icon="plus" className={css.minor} onClick={() => setSearching(programs.length)}>
          {t.minor}
        </Button>
      )}
    </div>
  );
}
