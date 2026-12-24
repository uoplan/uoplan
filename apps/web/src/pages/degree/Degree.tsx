import type { CourseStatus } from "@uoplan/degree";
import type { Degree as SavedDegree } from "@uoplan/planner";
import { defaultTerm } from "@uoplan/planner";
import { useCallback, useState } from "react";
import { knowsPast } from "../../app/degree.ts";
import { animate, useSwap, wantsLess } from "../../app/motion.ts";
import { Failed } from "../../app/Failed.tsx";
import { number } from "../../app/format.ts";
import { Page } from "../../app/Page.tsx";
import { planner, usePlanner } from "../../app/planner.ts";
import { programTitle } from "../../app/programs.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Button } from "../../ui/Button.tsx";
import { Icon } from "../../ui/Icon.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import { Bar } from "./Bar.tsx";
import { CourseLine } from "./CourseLine.tsx";
import css from "./Degree.module.css";
import { Immersion } from "./Immersion.tsx";
import { Making } from "./Making.tsx";
import { MoveDialog } from "./MoveDialog.tsx";
import { NextCourses } from "./NextCourses.tsx";
import { Requirements } from "./Requirements.tsx";
import { Settings } from "./Settings.tsx";
import { Start } from "./Start.tsx";
import { Terms } from "./Terms.tsx";
import { useDegreeProgress } from "./useDegree.ts";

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
    past: "Which courses have you passed?",
    pastSub: "Add them, and only what is left will show here.",
    addPast: "Add passed courses",
    needs: "What you still need",
    all: "You have a course for every requirement.",
    credits: "Credits",
    unused: "Not counted",
    unusedSub: "These do not fit a requirement. If your faculty accepts one, move it.",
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
    past: "Quels cours avez-vous réussis ?",
    pastSub: "Ajoutez-les, et seul ce qu’il vous reste s’affichera ici.",
    addPast: "Ajouter les cours réussis",
    needs: "Ce qu’il vous reste",
    all: "Vous avez un cours pour chaque exigence.",
    credits: "Crédits",
    unused: "Non comptés",
    unusedSub:
      "Ces cours ne correspondent à aucune exigence. Si votre faculté en accepte un, déplacez-le.",
    official:
      "Ceci est un guide, et non une vérification officielle. Consultez votre faculté avant de décider.",
  },
});

export function Degree() {
  const t = useText(text);
  const degree = usePlanner((s) => s.degree);
  const [editing, setEditing] = useSwap(false);
  // The name of a program that was chosen just now, until its page is ready.
  const [making, setMaking] = useState<string>();
  const [isNew, setIsNew] = useState(false);
  const start = (chosen: SavedDegree, title: string) =>
    animate("degree", () => {
      planner.setDegree(chosen);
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
  /** Set just now, so there may be more to tell. */
  isNew: boolean;
  onMade: () => void;
}

function Overview({ degree, editing, onEdit, making, isNew, onMade }: OverviewProps) {
  const t = useText(text);
  const terms = usePlanner((s) => s.terms);
  const upNext = terms.find((term) => term.id === defaultTerm(terms));
  const { value, missing, failed, retry } = useDegreeProgress(degree, upNext);
  const [moving, setMoving] = useState<string>();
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
  return (
    <>
      <Head {...{ degree, editing, onEdit, value }} />
      {editing && <Settings degree={degree} onClose={() => onEdit(false)} />}
      {summaries.length < degree.programs.length && (
        <p role="status" className={css.warning}>
          <Icon name="warning" />
          {t.gone}
        </p>
      )}
      {!editing && (isNew ? degree.passed.length === 0 : !knowsPast(degree)) && (
        <section className={`card row ${css.past}`}>
          <div className="grow">
            <h2>{t.past}</h2>
            <p className="mute">{t.pastSub}</p>
          </div>
          <Button look="primary" onClick={() => onEdit(true)}>
            {t.addPast}
          </Button>
        </section>
      )}
      <Terms data={data} courses={courses} upNext={upNext} missing={missing} />
      <div className={css.columns}>
        <div className={css.main}>
          {summaries.length > 0 &&
            cards.map(({ id, title, children }) => (
              <section key={id} className={`card ${css.needs}`}>
                <div className={css.title}>
                  <h2>{title}</h2>
                  <span className="mute small">{t.credits}</span>
                </div>
                {progress.complete && <p>{t.all}</p>}
                <Requirements requirements={children} plain={!hasTotal} onMove={setMoving} />
              </section>
            ))}
          {progress.unused.length > 0 && (
            <section className="card">
              <h2>{t.unused}</h2>
              <p className="mute">{t.unusedSub}</p>
              <ul>
                {progress.unused.map((code) => (
                  <CourseLine
                    key={code}
                    codes={[code]}
                    status={taken.find((c) => c.code === code)?.status}
                    onMove={setMoving}
                  />
                ))}
              </ul>
            </section>
          )}
        </div>
        <div className={css.side}>
          <NextCourses />
          {degree.immersion && (
            <Immersion
              taken={taken}
              isNursing={summaries.some((s) => /\bnursing|infirmi/i.test(s.title))}
            />
          )}
        </div>
      </div>
      <p className={`mute small ${css.official}`}>{t.official}</p>
      {moving && (
        <MoveDialog
          code={moving}
          requirements={progress.requirements}
          onClose={() => animate("close", () => setMoving(undefined))}
        />
      )}
    </>
  );
}

type Value = NonNullable<ReturnType<typeof useDegreeProgress>["value"]>;

function Head({ degree, editing, onEdit, value }: EditingProps & { value: Value }) {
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
