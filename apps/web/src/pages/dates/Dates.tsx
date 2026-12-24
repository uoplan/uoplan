import type { DatesFile, IsoDate } from "@uoplan/data/schema";
import { datesToCalendar } from "@uoplan/exchange/ics";
import { useRef } from "react";
import { useSwap } from "../../app/motion.ts";
import { school, useLoaded } from "../../app/data.ts";
import { download } from "../../app/download.ts";
import { Failed } from "../../app/Failed.tsx";
import { termName } from "../../app/format.ts";
import { Page } from "../../app/Page.tsx";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Button, IconButton } from "../../ui/Button.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import { DateRow } from "./DateRow.tsx";
import css from "./Dates.module.css";
import { currentTerm, entriesOf, isOver, openTerms, today } from "./entries.ts";
import type { Entry } from "./entries.ts";
import { NewTerms } from "./NewTerms.tsx";

const text = defineText({
  en: {
    title: "Important dates",
    term: "Term",
    addAll: "Add all to calendar",
    newTerms: "Notifications about new terms",
    undated: "Other dates",
    past: "Already passed",
    file: "Important dates",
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
    term: "Trimestre",
    addAll: "Tout ajouter au calendrier",
    newTerms: "Notifications sur les nouveaux trimestres",
    undated: "Autres dates",
    past: "Déjà passées",
    file: "Dates importantes",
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

const keyOf = (term: DatesFile["terms"][number]) => `${term.year} ${term.season}`;

export function Dates() {
  const t = useText(text);
  const language = useLanguage();
  const {
    value: file,
    failed,
    retry,
  } = useLoaded(`dates ${language}`, (data) => data.dates(language === "fr"));
  return (
    <Page title={t.title}>
      {file && <Terms file={file} />}
      {file === null && (
        <>
          <h1>{t.title}</h1>
          <p>{t.none}</p>
        </>
      )}
      {failed && <Failed retry={retry} />}
      {file === undefined && !failed && <Loading />}
    </Page>
  );
}

function Terms({ file }: { file: DatesFile }) {
  const t = useText(text);
  const language = useLanguage();
  const day = today();
  const terms = openTerms(file, day);
  const first = currentTerm(terms, day) ?? terms.at(-1);
  const [chosen, setChosen] = useSwap(first && keyOf(first));
  const term = terms.find((one) => keyOf(one) === chosen) ?? first;

  const aside = useRef<HTMLElement>(null);

  const entries = entriesOf(term?.dates ?? [], t.words);
  const past = entries.filter((entry) => entry.from && isOver(entry, day));
  const coming = entries.filter((entry) => entry.from && !isOver(entry, day));
  const undated = entries.filter((entry) => !entry.from);
  const name = term ? `${t.file}, ${termName(language, term)}` : t.file;
  const save = (list: Entry[]) => saveToCalendar(list, name);
  return (
    <>
      <div className={css.head}>
        <h1>{t.title}</h1>
        <Button icon="download" className="wide-only" onClick={() => save(coming)}>
          {t.addAll}
        </Button>
        <div className="phone-only">
          <div className={css.actions}>
            <IconButton
              icon="bell"
              label={t.newTerms}
              onClick={() => aside.current?.scrollIntoView({ behavior: "smooth" })}
            />
            <IconButton icon="download" label={t.addAll} onClick={() => save(coming)} />
          </div>
        </div>
      </div>
      <div role="group" aria-label={t.term} className={css.terms}>
        {terms.map((one) => (
          <Button key={keyOf(one)} pressed={one === term} onClick={() => setChosen(keyOf(one))}>
            {termName(language, one)}
          </Button>
        ))}
      </div>
      <div className={css.columns}>
        <div className={css.lists}>
          {coming.length > 0 && <List entries={coming} day={day} onSave={save} />}
          {undated.length > 0 && (
            <>
              <h2>{t.undated}</h2>
              <List entries={undated} day={day} />
            </>
          )}
          {past.length > 0 && (
            <>
              <h2>{t.past}</h2>
              <List entries={past} day={day} />
            </>
          )}
        </div>
        <aside ref={aside} className={css.aside}>
          <NewTerms />
          <section className="card stack">
            <h2>{t.check}</h2>
            <p className="mute">{t.why}</p>
            <a href={school.datesUrl}>{t.official}</a>
          </section>
        </aside>
      </div>
    </>
  );
}

interface ListProps {
  entries: Entry[];
  day: IsoDate;
  /** Absent when they cannot go in a calendar. */
  onSave?: (entries: Entry[]) => void;
}

function List({ entries, day, onSave }: ListProps) {
  const next = onSave && entries.find((entry) => entry.from && entry.from >= day);
  return (
    <ul className={`card ${css.list}`}>
      {entries.map((entry) => (
        <DateRow
          key={entry.id}
          entry={entry}
          day={day}
          next={next !== undefined && entry.from === next.from}
          wait={entry === next}
          onSave={onSave ? () => onSave([entry]) : undefined}
        />
      ))}
    </ul>
  );
}

function saveToCalendar(entries: Entry[], name: string): void {
  const dates = entries.map(({ id, title, detail, from, to }) => ({
    id,
    topic: title,
    text: detail,
    from,
    to,
    category: "",
    effect: "deadline" as const,
  }));
  download("uoplan-dates.ics", datesToCalendar(dates, { name }), "text/calendar");
}

function Loading() {
  const t = useText(text);
  return (
    <>
      <div className={css.head}>
        <h1>{t.title}</h1>
      </div>
      <div className={css.terms}>
        {[0, 1, 2].map((n) => (
          <Skeleton key={n} width={122} height={44} />
        ))}
      </div>
      <div className={css.columns}>
        <div className={`card ${css.list} ${css.loading}`}>
          {Array.from({ length: 9 }, (_, n) => (
            <Skeleton key={n} height={46} />
          ))}
        </div>
      </div>
    </>
  );
}
