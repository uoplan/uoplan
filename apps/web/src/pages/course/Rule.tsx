import { Link } from "@tanstack/react-router";
import type { Met, PrerequisiteStatus } from "@uoplan/degree";
import { courseSlug } from "@uoplan/data/words";
import { Fragment } from "react";
import { CourseText } from "../../app/CourseText.tsx";
import { useData } from "../../app/data.ts";
import { number, titleIn } from "../../app/format.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Icon } from "../../ui/Icon.tsx";
import css from "./Rule.module.css";

const text = defineText({
  en: {
    all: "and",
    any: "or",
    passed: "passed",
    planned: "planned",
    sameTerm: "or at the same time",
    credits: (count: string) => `${count} credits`,
    soFar: (done: string) => `you have ${done}`,
  },
  fr: {
    all: "et",
    any: "ou",
    passed: "réussi",
    planned: "prévu",
    sameTerm: "ou en même temps",
    credits: (count) => `${count} crédits`,
    soFar: (done) => `vous en avez ${done}`,
  },
});

/** A course as a small button-like link, ticked when it is passed. */
export function CourseChip({ code, met }: { code: string; met?: Met }) {
  const t = useText(text);
  const language = useLanguage();
  const course = useData()?.course(code);
  const title = course && titleIn(language, course);
  return (
    <Link
      to="/explore/course/$course"
      params={{ course: courseSlug(code) }}
      title={title}
      className={`${css.chip} ${met === "yes" ? css.passed : ""}`}
    >
      {met === "yes" && <Icon name="check" size={16} />}
      {code}
      {met === "planned" && `, ${t.planned}`}
      {met === "yes" && <span className="hidden">, {t.passed}</span>}
    </Link>
  );
}

/**
 * A prerequisite rule: parts joined by "and" or "or". Parts that hold parts get
 * a line each, and any deeper ones brackets.
 */
export function Rule({ status, depth = 0 }: { status: PrerequisiteStatus; depth?: number }) {
  const t = useText(text);
  const language = useLanguage();
  const { rule, met, credits } = status;
  if (rule.type === "course") {
    if (!rule.sameTerm) return <CourseChip code={rule.code} met={met} />;
    return (
      <span className={css.inline}>
        <CourseChip code={rule.code} met={met} />
        <span className="mute small">({t.sameTerm})</span>
      </span>
    );
  }
  if (rule.type === "other" || rule.type === "credits") {
    const done = credits?.done ?? 0;
    const words =
      rule.text ?? (rule.type === "credits" ? t.credits(number(language, rule.credits, 2)) : "");
    return (
      <span className={css.words}>
        <CourseText>{words}</CourseText>
        {done > 0 && met !== "yes" && ` (${t.soFar(number(language, done, 2))})`}
      </span>
    );
  }
  // "A and (B and C)" is "A and B and C".
  const of = status.of.flatMap((part) => (part.rule.type === rule.type ? part.of : part));
  const isStacked = depth === 0 && of.some((part) => part.of.length > 0);
  const hasBrackets = depth > 1;
  return (
    <div className={isStacked ? css.stacked : `${css.inline} ${hasBrackets ? css.brackets : ""}`}>
      {hasBrackets && "("}
      {of.map((part, i) => (
        <Fragment key={i}>
          {i > 0 && <span className={css.word}>{t[rule.type]}</span>}
          <Rule status={part} depth={depth + 1} />
        </Fragment>
      ))}
      {hasBrackets && ")"}
    </div>
  );
}
