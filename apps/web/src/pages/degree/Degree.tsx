import { openNeeds } from "@uoplan/degree";
import type { CourseStatus } from "@uoplan/degree";
import type { Degree as SavedDegree } from "@uoplan/planner";
import { defaultTerm } from "@uoplan/planner";
import { useCallback, useState } from "react";
import { school } from "../../app/data.ts";
import { knowsPast } from "../../app/degree.ts";
import { animate, wantsLess } from "../../app/motion.ts";
import { Failed } from "../../app/Failed.tsx";
import { number } from "../../app/format.ts";
import { Page } from "../../app/Page.tsx";
import { planner, usePlanner } from "../../app/planner.ts";
import { programTitle } from "../../app/programs.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Button } from "../../ui/Button.tsx";
import { Fold } from "../../ui/Fold.tsx";
import { Icon } from "../../ui/Icon.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import { Bar } from "./Bar.tsx";
import { Taken } from "./Courses.tsx";
import type { Mover } from "./Courses.tsx";
import css from "./Degree.module.css";
import { Immersion } from "./Immersion.tsx";
import { Making } from "./Making.tsx";
import { MovePlaces } from "./MovePlaces.tsx";
import { NextCourses } from "./NextCourses.tsx";
import { Passed } from "./Passed.tsx";
import { Requirements } from "./Requirements.tsx";
import { Settings } from "./Settings.tsx";
import { Start } from "./Start.tsx";
import { Terms } from "./Terms.tsx";
import { Transcript, withTranscript } from "./Transcript.tsx";
import { editDegree, useDegreeProgress } from "./useDegree.ts";

const text = defineText({
  en: {
    page: "Degree",
    doneOf: (done: string, total: string) => `${done} of ${total} credits done`,
    done: (done: string) => `${done} credits done`,
    started: (program: string, year: number) => `${program}, started ${year}`,
    change: "Change degree",
    legend: (done: string) => `${done} done`,
    planned: (planned: string) => `${planned} in progress or planned`,
    left: (left: string) => `${left} left`,
    unclear:
      "The catalogue lists several versions of this program together, so we cannot tell how many credits it takes.",
    gone: "Your program is not in the catalogue of that year. Change your degree to choose another.",
    needs: "What you still need",
    all: "You have a course for every requirement.",
    unlisted: "The catalogue does not list the courses of this program. Ask your faculty.",
    unused: "Not counted",
    unusedSub:
      "No requirement asks for these. If your faculty accepts one, click it to choose where it counts.",
    official: "This is a guide, not an official audit. Check with your faculty before you decide.",
  },
  fr: {
    page: "Diplôme",
    doneOf: (done, total) => `${done} crédits réussis sur ${total}`,
    done: (done) => `${done} crédits réussis`,
    started: (program, year) => `${program}, depuis ${year}`,
    change: "Changer de programme",
    legend: (done) => `${done} réussis`,
    planned: (planned) => `${planned} en cours ou prévus`,
    left: (left) => `${left} à faire`,
    unclear:
      "L’annuaire présente plusieurs versions de ce programme ensemble : nous ne pouvons pas dire combien de crédits il faut.",
    gone: "Votre programme n’est pas dans l’annuaire de cette année-là. Changez de programme pour en choisir un autre.",
    needs: "Ce qu’il vous reste",
    all: "Vous avez un cours pour chaque exigence.",
    unlisted: "L’annuaire n’énumère pas les cours de ce programme. Demandez à votre faculté.",
    unused: "Non comptés",
    unusedSub:
      "Aucune exigence ne demande ces cours. Si votre faculté en accepte un, cliquez dessus pour le compter.",
    official:
      "Ceci est un guide, et non une vérification officielle. Consultez votre faculté avant de décider.",
  },
});

export function Degree() {
  const t = useText(text);
  const degree = usePlanner((s) => s.degree);
  const [editing, setEditing] = useState(false);
  // The name of a program that was chosen just now, until its page is ready.
  const [making, setMaking] = useState<string>();
  const [isNew, setIsNew] = useState(false);
  const start = (chosen: SavedDegree, title: string) =>
    animate("degree", () => {
      planner.setDegree(chosen);
      scrollTo(0, 0);
      setIsNew(true);
      if (!wantsLess()) setMaking(title);
    });
  const unfold = useCallback(() => animate("unfold", () => setMaking(undefined)), []);
  return (
    <Page title={t.page}>
      {degree ? (
        <div className={isNew ? css.unfolding : css.all}>
          <Overview {...{ degree, editing, making, isNew }} onEdit={setEditing} onMade={unfold} />
        </div>
      ) : (
        <Start onSet={start} />
      )}
    </Page>
  );
}

interface EditingProps {
  degree: SavedDegree;
  /** Whether the settings are open. */
  editing: boolean;
  onEdit: (editing: boolean) => void;
}

interface OverviewProps extends EditingProps {
  making: string | undefined;
  /** Set just now, so there may be more to tell than the program. */
  isNew: boolean;
  onMade: () => void;
}

function Overview({ degree, editing, onEdit, making, isNew, onMade }: OverviewProps) {
  const t = useText(text);
  const terms = usePlanner((s) => s.terms);
  const upNext = terms.find((term) => term.id === defaultTerm(terms));
  // Stays while the courses are being added.
  const [asks] = useState(() => isNew || !knowsPast(degree));
  const { value, missing, failed, retry } = useDegreeProgress(degree, upNext);
  if (failed) return <Failed retry={retry} />;
  if (making !== undefined) {
    return <Making title={making} credits={value?.progress.total} onDone={onMade} />;
  }
  if (!value || !upNext) return <Loading />;

  const { data, summaries, progress, hasTotal, courses, taken } = value;
  // With several programs, each has its own card.
  const cards =
    summaries.length > 1
      ? progress.requirements.map((r) => ({ ...r, title: programTitle(r.title) }))
      : [{ id: "", title: t.needs, children: progress.requirements }];
  const plain = !hasTotal || progress.total === 0;
  // Only a transcript says when a course was passed, and it lists them all.
  const hasTranscript = degree.passed.some((course) => course.when);
  const asksPassed = asks && !editing && !hasTranscript;
  const mover: Mover = (code, close) => (
    <MovePlaces code={code} requirements={progress.requirements} onClose={close} />
  );
  return (
    <>
      <Head {...{ degree, editing, onEdit, value }} canUpload={!editing && !asksPassed} />
      <Fold open={editing} gap="var(--gap)" className={css.settings}>
        <Settings degree={degree} onClose={() => onEdit(false)} />
      </Fold>
      {summaries.length < degree.programs.length && (
        <p role="status" className={css.warning}>
          <Icon name="warning" />
          {t.gone}
        </p>
      )}
      {asks && (
        <Fold open={asksPassed} gap="var(--gap)" className={css.settings}>
          <Passed passed={degree.passed} />
        </Fold>
      )}
      <Terms
        data={data}
        courses={courses}
        upNext={upNext}
        missing={missing}
        withEarlier={editing || !asks}
      />
      <div className={css.columns}>
        <div className={css.main}>
          {summaries.length > 0 &&
            cards.map(({ id, title, children }) => (
              <section key={id} className={`card ${css.needs}`}>
                <h2>{title}</h2>
                {!plain && progress.complete && <p>{t.all}</p>}
                {children.length === 0 && <p className="mute">{t.unlisted}</p>}
                <Requirements requirements={children} plain={plain} mover={mover} />
              </section>
            ))}
          {progress.unused.length > 0 && (
            <section className="card">
              <h2>{t.unused}</h2>
              <p className={`mute ${css.unused}`}>{t.unusedSub}</p>
              <Taken
                courses={progress.unused.map((code) => ({
                  code,
                  status: taken.find((c) => c.code === code)?.status,
                }))}
                mover={mover}
              />
            </section>
          )}
        </div>
        <div className={css.side}>
          {!(progress.complete && !plain) && (
            <NextCourses
              onlyElectives={!plain && openNeeds(progress).every((n) => n.courses.length === 0)}
            />
          )}
          {degree.immersion && (
            <Immersion
              taken={taken}
              isNursing={summaries.some((s) => /\bnursing|infirmi/i.test(s.title))}
            />
          )}
        </div>
      </div>
      <p className={`mute small ${css.official}`}>{t.official}</p>
    </>
  );
}

type Value = NonNullable<ReturnType<typeof useDegreeProgress>["value"]>;

interface HeadProps extends EditingProps {
  value: Value;
  /** Unless there is a field for it further down. */
  canUpload: boolean;
}

function Head({ degree, editing, onEdit, value, canUpload }: HeadProps) {
  const t = useText(text);
  const language = useLanguage();
  const { progress, summaries, hasTotal, taken } = value;
  const creditsOf = (status: CourseStatus) =>
    taken.reduce((sum, course) => sum + (course.status === status ? course.credits : 0), 0);
  // Without a total, what counts is not certain either.
  const done = hasTotal ? progress.done : creditsOf("done");
  const planned = hasTotal ? progress.planned : creditsOf("planned");
  const show = (credits: number) => number(language, credits, 2);
  const names = summaries.map((s) => programTitle(s.title)).join(" + ");
  const program = names ? t.started(names, degree.year) : String(degree.year);
  const legend = [
    t.legend(show(done)),
    t.planned(show(planned)),
    ...(hasTotal ? [t.left(show(progress.left))] : []),
  ];
  return (
    <header className={css.top}>
      <div className={css.heading}>
        <div className="grow">
          <h1>{hasTotal ? t.doneOf(show(done), show(progress.total)) : t.done(show(done))}</h1>
          <p id="program" className="mute wide-only">
            {program}
          </p>
          <button
            type="button"
            id="program-button"
            className={`${css.program} phone-only`}
            aria-label={`${program}. ${t.change}`}
            aria-expanded={editing}
            onClick={() => onEdit(!editing)}
          >
            {program.slice(0, program.lastIndexOf(" ") + 1)}
            {/* The pencil never stands alone on a line. */}
            <span>
              {program.slice(program.lastIndexOf(" ") + 1)}
              <Icon name="edit" size={16} />
            </span>
          </button>
        </div>
        {canUpload && school.has.transcripts && (
          <Transcript small onRead={(found) => editDegree((now) => withTranscript(now, found))} />
        )}
        {!editing && (
          <Button className="wide-only" onClick={() => onEdit(true)}>
            {t.change}
          </Button>
        )}
      </div>
      {hasTotal && (
        <Bar thick done={done} planned={planned} total={progress.total} label={legend.join(", ")} />
      )}
      <ul className={css.legend}>
        {legend.map((part) => (
          <li key={part}>{part}</li>
        ))}
      </ul>
      {!hasTotal && <p className="mute">{t.unclear}</p>}
    </header>
  );
}

const Loading = () => (
  <div aria-busy="true" className={css.loading}>
    <Skeleton width={420} height={42} />
    <Skeleton width={300} height={22} />
    <Skeleton height={14} />
    <div className={css.loadingTerms}>
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} height={250} />
      ))}
    </div>
    <Skeleton height={420} />
  </div>
);
