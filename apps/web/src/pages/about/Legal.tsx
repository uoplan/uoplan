import { useState } from "react";
import type { ReactNode } from "react";
import { countsVisits, setCountsVisits } from "../../app/analytics.ts";
import { school } from "../../app/data.ts";
import { Page } from "../../app/Page.tsx";
import { defineText, useText } from "../../app/text.ts";
import type { Text } from "../../app/text.ts";
import { Switch } from "../../ui/Switch.tsx";
import { CONTACT_EMAIL } from "./legal.ts";
import type { LegalText } from "./legal.ts";
import { privacy } from "./privacy.ts";
import css from "./Reading.module.css";
import { terms } from "./terms.ts";

const text = defineText({
  en: {
    count: "Count my visits",
    why: "Visit counts show us which pages people use. Your choice is kept on this device.",
  },
  fr: {
    count: "Compter mes visites",
    why: "Le décompte nous montre quelles pages sont utilisées. Votre choix est conservé sur cet appareil.",
  },
});

export const Privacy = () => (
  <Legal of={privacy(school)}>
    <CountVisits />
  </Legal>
);

export const Terms = () => <Legal of={terms(school)} />;

function CountVisits() {
  const t = useText(text);
  const [on, setOn] = useState(countsVisits);
  const change = (next: boolean) => {
    setCountsVisits(next);
    setOn(next);
  };
  return (
    <div className="card">
      <Switch label={t.count} on={on} onChange={change}>
        {t.why}
      </Switch>
    </div>
  );
}

function Legal({ of, children }: { of: Text<LegalText>; children?: ReactNode }) {
  const legal = useText(of);
  return (
    <Page title={legal.title} narrow>
      <div className={`${css.reading} ${css.long}`}>
        <h1>{legal.title}</h1>
        <p className="mute">{legal.lastUpdated}</p>
        <p>{legal.intro}</p>
        {children}
        {legal.sections.map(({ heading, paragraphs = [], bullets = [] }) => (
          <section key={heading}>
            <h2>{heading}</h2>
            {paragraphs.map((line) => (
              <p key={line}>{withLink(line)}</p>
            ))}
            {bullets.length > 0 && (
              <ul>
                {bullets.map((line) => (
                  <li key={line}>{withLink(line)}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </Page>
  );
}

/** Makes our address in a sentence a link. */
function withLink(line: string) {
  const [before, after] = line.split(CONTACT_EMAIL);
  if (after === undefined) return line;
  return (
    <>
      {before}
      <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
      {after}
    </>
  );
}
