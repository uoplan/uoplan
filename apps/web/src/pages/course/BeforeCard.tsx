import type { Course } from "@uoplan/data";
import { opensDoorTo, prerequisiteStatus } from "@uoplan/degree";
import type { Met } from "@uoplan/degree";
import { useMemo } from "react";
import { CourseText } from "../../app/CourseText.tsx";
import { useLoaded } from "../../app/data.ts";
import { knowsPast } from "../../app/degree.ts";
import { animate } from "../../app/motion.ts";
import { useHere } from "../../app/place.ts";
import { usePlanner } from "../../app/planner.ts";
import { recordOf } from "../../app/record.ts";
import { defineText, useText } from "../../app/text.ts";
import { Icon } from "../../ui/Icon.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import css from "./CoursePage.module.css";
import { CourseChip, Rule } from "./Rule.tsx";
import { hasPassed, saysAll } from "./rules.ts";
import own from "./Rule.module.css";

const text = defineText<{
  title: string;
  tick: string;
  opens: string;
  more: (n: number) => string;
  wording: string;
  precludes: string;
  met: Record<Met, string>;
}>({
  en: {
    title: "Before you take it",
    tick: "A tick means you have passed it.",
    opens: "Opens the door to",
    more: (n) => `${n} more`,
    wording: "In the school’s words:",
    precludes: "No credit together with:",
    met: {
      yes: "You have what you need.",
      planned: "You will have what you need once you pass your planned courses.",
      no: "You are still missing something.",
      unknown: "Check with the school whether you meet these.",
    },
  },
  fr: {
    title: "Avant de le suivre",
    tick: "Un crochet indique un cours que vous avez réussi.",
    opens: "Ouvre la porte à",
    more: (n) => `${n} de plus`,
    wording: "Selon l’établissement :",
    precludes: "Aucun crédit en plus de :",
    met: {
      yes: "Vous avez tout ce qu’il faut.",
      planned: "Vous aurez tout ce qu’il faut une fois vos cours prévus réussis.",
      no: "Il vous manque encore quelque chose.",
      unknown: "Vérifiez auprès de l’établissement si vous répondez à ces exigences.",
    },
  },
});

/** What a course asks for first, and which courses ask for it. */
export function BeforeCard({
  course,
  wording,
  precludes,
}: {
  course: Course;
  wording?: string;
  precludes?: string;
}) {
  const t = useText(text);
  const { value, failed } = useLoaded("requires", async (data) => ({
    data,
    requires: await data.requires(),
  }));
  const degree = usePlanner((s) => s.degree);
  const plans = usePlanner((s) => s.plans);
  const terms = usePlanner((s) => s.terms);
  const term = usePlanner((s) => s.term);
  const rule = value?.requires[course.code];
  const status = useMemo(
    () =>
      rule &&
      value &&
      prerequisiteStatus(rule, recordOf(value.data, { degree, plans, terms, term })),
    [rule, value, degree, plans, terms, term],
  );
  const opened = useMemo(
    () =>
      value
        ? opensDoorTo(value.requires, course.code).filter((code) => value.data.courses.has(code))
        : [],
    [value, course.code],
  );
  if (!value && !failed) {
    return (
      <div className={css.before}>
        <Skeleton height={220} />
      </div>
    );
  }
  // Many courses ask for nothing first, which needs no words.
  const asks = Boolean(status || wording || precludes);
  if (!asks && opened.length === 0) return null;
  const knowsStudent = degree !== null && knowsPast(degree);
  return (
    <section className={`card stack ${css.before}`}>
      {asks && <h2>{t.title}</h2>}
      {status && <Rule status={status} />}
      {status && knowsStudent && (
        <p className="mute small">
          {t.met[status.met]} {hasPassed(status) && t.tick}
        </p>
      )}
      {wording && !(rule && saysAll(rule, wording)) && (
        <p className="mute small">
          {status && t.wording} <CourseText>{wording}</CourseText>
        </p>
      )}
      {precludes && (
        <p className="mute small">
          {t.precludes} <CourseText>{precludes}</CourseText>
        </p>
      )}
      {opened.length > 0 && (
        <>
          <h2 className={asks ? own.second : undefined}>{t.opens}</h2>
          <Opened codes={opened} />
        </>
      )}
    </section>
  );
}

/** At first, with the chip for the others: two lines or so. */
const SHOWN = 8;

/** The courses in a row of chips, of which the last one shows the rest. */
function Opened({ codes }: { codes: readonly string[] }) {
  const t = useText(text);
  const [all, setAll] = useHere("all opened", false);
  // The chip would take the place of a single course.
  const shown = all || codes.length <= SHOWN + 1 ? codes : codes.slice(0, SHOWN);
  const more = codes.length - shown.length;
  return (
    <ul className="row">
      {shown.map((code) => (
        <li key={code}>
          <CourseChip code={code} />
        </li>
      ))}
      {more > 0 && (
        <li>
          <button
            type="button"
            className={`${own.chip} ${own.more}`}
            onClick={() => animate("swap", () => setAll(true))}
          >
            {t.more(more)}
            <Icon name="right" size={16} />
          </button>
        </li>
      )}
    </ul>
  );
}
