import { useNavigate, useParams, useRouterState } from "@tanstack/react-router";
import type { SchoolData } from "@uoplan/data";
import type { ProgramSummary } from "@uoplan/data/schema";
import { catalogueOf, evaluateDegree } from "@uoplan/degree";
import type { Progress } from "@uoplan/degree";
import { useState } from "react";
import { track } from "../../app/analytics.ts";
import { useLoaded } from "../../app/data.ts";
import { addsUp, loadPrograms } from "../../app/degree.ts";
import { Failed, NotFound } from "../../app/Failed.tsx";
import { number } from "../../app/format.ts";
import { Page } from "../../app/Page.tsx";
import { planner, usePlanner } from "../../app/planner.ts";
import { programTitle } from "../../app/programs.ts";
import { schoolYear } from "../../app/termKeys.ts";
import { defineText, plural, useLanguage, useText } from "../../app/text.ts";
import { useKept } from "../../app/useKept.ts";
import { BackLink } from "../../ui/BackLink.tsx";
import { Button, LinkButton } from "../../ui/Button.tsx";
import { PageHead } from "../../ui/PageHead.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import { SideTimetable } from "../courses/Chosen.tsx";
import { Requirements } from "../degree/Requirements.tsx";
import { YearChoice } from "../degree/YearChoice.tsx";
import css from "./Program.module.css";

const text = defineText({
  en: {
    credit: "credit",
    credits: "credits",
    graduate: "Graduate studies",
    year: "For students who started in",
    make: "Make this my degree",
    add: "Add to my degree",
    yours: "See your progress",
    courses: "Courses",
    requirements: "Requirements",
    gone: (year: number) => `This program is not in the ${year} catalogue. Choose another year.`,
    empty: "The catalogue lists no courses for this program.",
    official: "Taken from the official catalogue, which has the final word.",
  },
  fr: {
    courses: "Cours",
    credit: "crédit",
    credits: "crédits",
    graduate: "Études supérieures",
    year: "Pour les personnes qui ont commencé en",
    make: "Choisir ce programme",
    add: "Ajouter à mon programme",
    yours: "Voir votre progrès",
    requirements: "Exigences",
    gone: (year) =>
      `Ce programme n’est pas dans l’annuaire de ${year}. Choisissez une autre année.`,
    empty: "L’annuaire ne donne aucun cours pour ce programme.",
    official: "Tiré de l’annuaire officiel, qui a le dernier mot.",
  },
});

/** The address of a program is its slug, which may hold "/" and "#". */
function useSlug(): string {
  const { _splat = "" } = useParams({ strict: false });
  const hash = useRouterState({ select: (s) => s.location.hash });
  // Some old links have the "#" as it is, so that it looks like a place on the page.
  return [_splat.replaceAll(/^\/+|\/+$/g, ""), hash].filter(Boolean).join("#");
}

export function Program() {
  const slug = useSlug();
  const own = usePlanner((s) => s.degree?.year);
  const [currentYear] = useState(() => schoolYear(new Date()));
  // Chosen by the reader; it stays when they go on to another program.
  const [chosen, setChosen] = useState<number>();
  const wanted = chosen ?? own ?? currentYear;

  const { value, failed, retry } = useLoaded(`${slug} ${wanted}`, async (data) => {
    const found = await requirementsOf(data, slug, wanted);
    if (found) return found;
    // Not in that year: any other year still tells what it is.
    const last = await newestYearWith(data, slug);
    const other = last ? await requirementsOf(data, slug, last) : null;
    return other && { ...other, isGone: chosen !== undefined };
  });
  const kept = useKept(value);
  if (failed) return <Failed retry={retry} />;
  if (value === null) return <NotFound />;
  if (kept?.summary.slug !== slug) return <Loading />;
  return <Overview {...kept} year={kept.isGone ? wanted : kept.year} onYear={setChosen} />;
}

interface Found {
  summary: ProgramSummary;
  progress: Progress & { hasTotal: boolean };
  year: number;
  /** Not in the year the reader chose, so another year's is there for its name. */
  isGone: boolean;
}

async function requirementsOf(data: SchoolData, slug: string, year: number): Promise<Found | null> {
  const { summaries, programs } = await loadPrograms(data, year, [slug]);
  const [summary] = summaries;
  if (!summary) return null;
  const catalogue = catalogueOf(data);
  const progress = evaluateDegree({ programs, taken: [], catalogue });
  const hasTotal = addsUp(summary, progress.total, catalogue.usualCredits);
  return { summary, progress: { ...progress, hasTotal }, year, isGone: false };
}

async function newestYearWith(data: SchoolData, slug: string): Promise<number | undefined> {
  const years = await Promise.all(
    data.index.programYears.map(async ({ year }) => ({ year, all: await data.programs(year) })),
  );
  return years.find(({ all }) => all.some((p) => p.slug === slug))?.year;
}

function Overview({
  summary,
  progress,
  year,
  isGone,
  onYear,
}: Found & { onYear: (year: number) => void }) {
  const t = useText(text);
  const language = useLanguage();
  const title = programTitle(summary.title);
  const { total, hasTotal } = progress;
  const credits = `${number(language, total, 2)} ${plural(language, total, t.credit, t.credits)}`;
  const facts = [
    ...(hasTotal ? [credits] : []),
    ...(summary.level === "graduate" ? [t.graduate] : []),
  ];
  return (
    <Page title={title}>
      <BackLink to="/explore">{t.courses}</BackLink>
      <PageHead
        title={title}
        facts={facts.map((fact) => (
          <li key={fact}>{fact}</li>
        ))}
        action={!isGone && <ChooseButton summary={summary} year={year} />}
      />
      <div className={css.columns}>
        <section className="card">
          <h2>{t.requirements}</h2>
          {isGone && <p className={css.note}>{t.gone(year)}</p>}
          {!isGone && progress.requirements.length === 0 && <p className={css.note}>{t.empty}</p>}
          {!isGone && <Requirements requirements={progress.requirements} plain open />}
        </section>
        <div className={css.side}>
          <div className="card stack">
            <YearChoice label={t.year} year={year} onChoose={onYear} />
            <p className="mute small">{t.official}</p>
          </div>
          <SideTimetable />
        </div>
      </div>
    </Page>
  );
}

function ChooseButton({ summary, year }: { summary: ProgramSummary; year: number }) {
  const t = useText(text);
  const navigate = useNavigate();
  const degree = usePlanner((s) => s.degree);
  const { slug, kind } = summary;
  if (degree?.programs.includes(slug)) {
    return (
      <LinkButton to="/degree" icon="degree">
        {t.yours}
      </LinkButton>
    );
  }
  const isAddition = degree !== null && kind === "minor";
  const choose = () => {
    const base = degree ?? { passed: [], later: {}, assigned: {}, immersion: false };
    planner.setDegree(
      isAddition
        ? { ...degree, programs: [...degree.programs, slug] }
        : { ...base, programs: [slug], year, assigned: {} },
    );
    track("degree_set");
    void navigate({ to: "/degree" });
  };
  return (
    <Button look="primary" icon={isAddition ? "plus" : "degree"} onClick={choose}>
      {isAddition ? t.add : t.make}
    </Button>
  );
}

const Loading = () => (
  <Page title="">
    <div aria-busy="true" className="stack">
      <Skeleton width="70%" height={40} />
      <Skeleton width={120} height={22} />
      <Skeleton width={210} height={44} />
      <Skeleton height={74} />
      <Skeleton height={480} />
    </div>
  </Page>
);
