import { school } from "../../app/data.ts";
import { Page } from "../../app/Page.tsx";
import { useText } from "../../app/text.ts";
import type { Text } from "../../app/text.ts";
import { CONTACT_EMAIL } from "./legal.ts";
import type { LegalText } from "./legal.ts";
import { privacy } from "./privacy.ts";
import css from "./Reading.module.css";
import { terms } from "./terms.ts";

export const Privacy = () => <Legal of={privacy(school)} />;

export const Terms = () => <Legal of={terms(school)} />;

function Legal({ of }: { of: Text<LegalText> }) {
  const legal = useText(of);
  return (
    <Page title={legal.title} narrow>
      <div className={`${css.reading} ${css.long}`}>
        <h1>{legal.title}</h1>
        <p className="mute">{legal.lastUpdated}</p>
        <p>{legal.intro}</p>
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
