/** Someone else's timetable, opened from a link. */

import { useNavigate } from "@tanstack/react-router";
import { SCHOOLS } from "@uoplan/data/school";
import { decodeShare } from "@uoplan/exchange/share";
import { classSlots, COLORS, loadSnapshots } from "@uoplan/planner";
import { useEffect, useMemo } from "react";
import { school, useLoaded } from "../../app/data.ts";
import { Failed } from "../../app/Failed.tsx";
import { termName } from "../../app/format.ts";
import { useTitle } from "../../app/Page.tsx";
import { planner, usePlan } from "../../app/planner.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Button } from "../../ui/Button.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import css from "./SharedTimetable.module.css";
import { Week } from "./Week.tsx";

const text = defineText({
  en: {
    title: "A shared timetable",
    use: "Use this timetable",
    mine: "Back to mine",
    replaces: "This replaces your courses for the term. You can undo it.",
    gone: "This link does not work",
    goneWhy: "It may be incomplete, from an older version of uoplan, or for a term that is over.",
    start: "Go to your timetable",
  },
  fr: {
    title: "Un horaire partagé",
    use: "Utiliser cet horaire",
    mine: "Revenir au mien",
    replaces: "Vos cours pour cette session seront remplacés. Vous pourrez annuler.",
    gone: "Ce lien ne fonctionne pas",
    goneWhy:
      "Il est peut-être incomplet, d’une ancienne version d’uoplan, ou pour une session terminée.",
    start: "Aller à votre horaire",
  },
});

export function SharedTimetable({ code }: { code: string }) {
  const t = useText(text);
  const language = useLanguage();
  const navigate = useNavigate();
  const mine = usePlan();
  const shared = useMemo(() => decodeShare(code), [code]);
  const elsewhere = shared !== null && shared.school !== school.id;
  useTitle(shared?.title ?? t.title);

  useEffect(() => {
    // The link says which school it is for, whatever the address says.
    if (elsewhere) {
      location.replace(`${SCHOOLS[shared.school].base}/schedule?t=${encodeURIComponent(code)}`);
    }
  }, [elsewhere, shared, code]);

  const { value, failed, retry } = useLoaded(code, async (data) => {
    const term = shared && data.term(shared.term);
    if (!term || elsewhere) return null;
    const snapshots = await loadSnapshots(data, term.id, Object.keys(shared.timetable));
    return { term, snapshots };
  });

  const leave = () => void navigate({ to: "/", replace: true });
  if (failed) return <Failed retry={retry} />;
  if (elsewhere || value === undefined) {
    return (
      <main className={css.shared}>
        <Skeleton width={280} height={34} />
        <Skeleton height={560} />
      </main>
    );
  }
  if (!shared || !value) {
    return (
      <main className="card stack" style={{ margin: "auto", maxWidth: 460 }}>
        <h1>{t.gone}</h1>
        <p className="mute">{t.goneWhy}</p>
        <div>
          <Button look="primary" onClick={leave}>
            {t.start}
          </Button>
        </div>
      </main>
    );
  }

  const { timetable } = shared;
  const codes = Object.keys(timetable);
  const use = () => {
    void planner.open(value.term.id, timetable);
    leave();
  };
  return (
    <main className={css.shared}>
      <div className={css.head}>
        <div className="grow">
          <h1>{shared.title ?? t.title}</h1>
          <p className="mute">{termName(language, value.term)}</p>
        </div>
        {mine.courses.length > 0 && <Button onClick={leave}>{t.mine}</Button>}
        <Button look="primary" onClick={use}>
          {t.use}
        </Button>
      </div>
      <Week
        slots={classSlots(value.term, timetable, value.snapshots)}
        colors={Object.fromEntries(codes.map((c, i) => [c, i % COLORS]))}
      />
      <ul className={css.courses}>
        {codes.map((c, i) => (
          <li key={c} className={`color-${i % COLORS}`}>
            <b>{c}</b> {value.snapshots[c]?.title}
          </li>
        ))}
      </ul>
      {mine.courses.length > 0 && <p className="mute small">{t.replaces}</p>}
    </main>
  );
}
