import { date } from "../../app/format.ts";
import { Page } from "../../app/Page.tsx";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { NEWS } from "./news.ts";
import css from "./Reading.module.css";

const text = defineText({
  en: { title: "What’s new", all: "See every change on GitHub" },
  fr: { title: "Nouveautés", all: "Voir tous les changements sur GitHub" },
});

const CHANGELOG = "https://github.com/uoplan/uoplan/blob/main/CHANGELOG.md";

export function News() {
  const t = useText(text);
  const language = useLanguage();
  return (
    <Page title={t.title} narrow>
      <div className={css.reading}>
        <h1>{t.title}</h1>
        {NEWS.map((entry) => (
          <section key={entry.en.title}>
            <h2>{entry[language].title}</h2>
            <time dateTime={entry.month.slice(0, 7)}>
              {capital(date(language, entry.month, { month: "long", year: "numeric" }))}
            </time>
            {entry[language].body.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </section>
        ))}
        <a href={CHANGELOG}>{t.all}</a>
      </div>
    </Page>
  );
}

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
