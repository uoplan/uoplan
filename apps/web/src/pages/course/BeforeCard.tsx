import type { Course } from "@uoplan/data";
import { opensDoorTo, prerequisiteStatus } from "@uoplan/degree";
import type { Met } from "@uoplan/degree";
import { useMemo } from "react";
import { CourseText } from "../../app/CourseText.tsx";
import { useLoaded } from "../../app/data.ts";
import { knowsPast } from "../../app/degree.ts";
import { usePlanner } from "../../app/planner.ts";
import { recordOf } from "../../app/record.ts";
import { defineText, useText } from "../../app/text.ts";
import { ShowMore } from "../../ui/ShowMore.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import css from "./CoursePage.module.css";
import { CourseChip, Rule } from "./Rule.tsx";
import { hasPassed, saysAll } from "./rules.ts";
import own from "./Rule.module.css";

const text = defineText<{
  title: string;
  none: string;
  tick: string;
  opens: string;
  wording: string;
  precludes: string;
  met: Record<Met, string>;
}>({
  en: {
    title: "Before you take it",
    none: "No prerequisites are listed.",
    tick: "A tick means you have passed it.",
    opens: "Opens the door to",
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
    none: "Aucun préalable n’est indiqué.",
    tick: "Un crochet indique un cours que vous avez réussi.",
    opens: "Ouvre la porte à",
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
  const knowsStudent = degree !== null && knowsPast(degree);
  return (
    <section className={`card stack ${css.before}`}>
      <h2>{t.title}</h2>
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
      {!status && !wording && <p className="mute">{t.none}</p>}
      {precludes && (
        <p className="mute small">
          {t.precludes} <CourseText>{precludes}</CourseText>
        </p>
      )}
      {opened.length > 0 && (
        <>
          <h2 className={own.second}>{t.opens}</h2>
          <ShowMore total={opened.length} step={8}>
            {(shown) => (
              <ul className="row">
                {opened.slice(0, shown).map((code) => (
                  <li key={code}>
                    <CourseChip code={code} />
                  </li>
                ))}
              </ul>
            )}
          </ShowMore>
        </>
      )}
    </section>
  );
}
