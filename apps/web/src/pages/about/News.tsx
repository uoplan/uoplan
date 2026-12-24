import { date } from "../../app/format.ts";
import { Page } from "../../app/Page.tsx";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { NEWS } from "./news.ts";
import css from "./News.module.css";

const text = defineText({
  en: { title: "What’s new", all: "See every change on GitHub" },
  fr: { title: "Nouveautés", all: "Voir tous les changements sur GitHub" },
});

const CHANGELOG = "https://github.com/uoplan/uoplan/blob/main/CHANGELOG.md";

/** The entries of each month, in the order they are in. */
const months = [...new Set(NEWS.map((entry) => entry.month))].map(
  (month) => [month, NEWS.filter((entry) => entry.month === month)] as const,
);

export function News() {
  const t = useText(text);
  const language = useLanguage();
  return (
    <Page title={t.title}>
      <div className={css.sheet}>
        <h1>{t.title}</h1>
        {months.map(([month, entries]) => (
          <section key={month} className={css.month}>
            <h2>
              <time dateTime={month.slice(0, 7)}>
                {capital(date(language, month, { month: "long", year: "numeric" }))}
              </time>
            </h2>
            <ul>
              {entries.map((entry) => (
                <li key={entry.en.title}>
                  <h3>{entry[language].title}</h3>
                  {entry[language].body.map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                </li>
              ))}
            </ul>
          </section>
        ))}
        <a href={CHANGELOG}>{t.all}</a>
      </div>
    </Page>
  );
}

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
