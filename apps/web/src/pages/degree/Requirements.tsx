import type { Requirement } from "@uoplan/degree";
import { useState } from "react";
import { number } from "../../app/format.ts";
import { defineText, plural, useLanguage, useText } from "../../app/text.ts";
import { Fold } from "../../ui/Fold.tsx";
import { Icon } from "../../ui/Icon.tsx";
import { AmountRing } from "./AmountRing.tsx";
import { CourseNeeds } from "./CourseNeeds.tsx";
import { Taken, ToTake } from "./Courses.tsx";
import type { Mover } from "./Courses.tsx";
import css from "./Requirements.module.css";
import { arrange, singleCourses, tidyTitle } from "./requirementText.ts";

const text = defineText({
  en: {
    ofCredits: (done: string, total: string) => `${done} of ${total} credits`,
    credit: "credit",
    credits: "credits",
    required: "Required courses",
    list: "Courses from a list",
    electives: "Electives",
    oneOf: "One of these options",
    option: (n: number) => `Option ${n}`,
    part: "More requirements",
    checks: "Check these yourself",
    yours: "Fits your courses best",
  },
  fr: {
    ofCredits: (done, total) => `${done} crédits sur ${total}`,
    credit: "crédit",
    credits: "crédits",
    required: "Cours obligatoires",
    list: "Cours à choisir dans une liste",
    electives: "Cours au choix",
    oneOf: "Une de ces options",
    option: (n) => `Option ${n}`,
    part: "Autres exigences",
    checks: "À vérifier vous-même",
    yours: "Correspond le mieux à vos cours",
  },
});

/** What a requirement is called: the catalogue's words, or what sort it is. */
export function useRequirementName(): (requirement: Requirement) => string {
  const t = useText(text);
  return ({ title, kind, needs }) => {
    const tidy = tidyTitle(title);
    if (tidy) return tidy;
    if (kind === "one") return t.oneOf;
    if (kind === "all") return t.part;
    if (
      needs.some((need) => need.courses.length + need.filters.length > 1 && need.courses.length > 0)
    )
      return t.list;
    return needs.some((need) => need.filters.length > 0) ? t.electives : t.required;
  };
}

interface Props {
  requirements: readonly Requirement[];
  /** Only what is asked, for someone who does not follow this program. */
  plain?: boolean;
  /** Shows the courses at once. */
  open?: boolean;
  mover?: Mover;
}

/** One row per requirement, which opens to show the courses. Every level looks the same. */
export function Requirements({ requirements, plain, open, mover }: Props) {
  const t = useText(text);
  const nameOf = useRequirementName();
  const { required, others, checks } = arrange(requirements);
  return (
    <div className={css.rows}>
      {required.length > 0 && (
        <Row name={t.required} plain={plain} open={open} amounts={required}>
          <Singles requirements={required} mover={mover} />
        </Row>
      )}
      {others.map((requirement) => (
        <Row
          key={requirement.id}
          name={nameOf(requirement)}
          plain={plain}
          open={open}
          amounts={[requirement]}
        >
          <Body {...{ requirement, plain, mover }} />
        </Row>
      ))}
      <Checks checks={checks} plain={plain} open={open} />
    </div>
  );
}

const sum = (amounts: readonly Requirement[], part: "credits" | "done" | "planned") =>
  amounts.reduce((all, amount) => all + amount[part], 0);

interface RowProps {
  name: string;
  /** Under the name, where there are no credits to show. */
  note?: string;
  plain?: boolean;
  open?: boolean;
  /** Absent for what has no credits. */
  amounts?: readonly Requirement[];
  children: React.ReactNode;
}

function Row({ name, note, plain, open: isOpen = false, amounts = [], children }: RowProps) {
  const t = useText(text);
  const language = useLanguage();
  const [open, setOpen] = useState(isOpen);
  const isComplete = !plain && amounts.length > 0 && amounts.every((amount) => amount.complete);
  const show = (credits: number) => number(language, credits, 2);
  const total = sum(amounts, "credits");
  const covered = sum(amounts, "done") + sum(amounts, "planned");
  const credits = plain
    ? `${show(total)} ${plural(language, total, t.credit, t.credits)}`
    : t.ofCredits(show(covered), show(total));
  const under = [total > 0 && credits, note].filter(Boolean).join(", ");
  return (
    <div className={css.row} data-complete={isComplete || undefined}>
      <button
        type="button"
        className={css.head}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {!plain &&
          (amounts.length > 0 ? (
            <AmountRing
              done={sum(amounts, "done")}
              planned={sum(amounts, "planned")}
              total={total}
              complete={isComplete}
            />
          ) : (
            <span className={css.sign}>
              <Icon name="book" />
            </span>
          ))}
        <span className="grow">
          <span className={css.name}>{name}</span>
          {under && <span className={css.under}>{under}</span>}
        </span>
        <Icon name="down" size={16} />
      </button>
      <Fold open={open}>
        <div className={css.body} data-plain={plain || undefined}>
          {children}
        </div>
      </Fold>
    </div>
  );
}

/** What is left first, as that is the question. */
function Singles({ requirements, mover }: { requirements: readonly Requirement[]; mover?: Mover }) {
  const left = requirements.flatMap((requirement) => {
    if (!singleCourses(requirement)) return requirement.needs.map((need) => need.courses);
    return requirement.courses.length === 0 ? [singleCourses(requirement) ?? []] : [];
  });
  const taken = requirements.flatMap((requirement) =>
    requirement.courses.slice(0, singleCourses(requirement) ? 1 : undefined),
  );
  return (
    <>
      <ToTake choices={left} />
      <Taken courses={taken} mover={mover} />
    </>
  );
}

type BodyProps = Omit<Props, "requirements" | "open"> & { requirement: Requirement };

function Body({ requirement, plain, mover }: BodyProps) {
  const t = useText(text);
  const nameOf = useRequirementName();
  const { kind, courses, needs, children, chosen } = requirement;
  if (kind === "courses") {
    return (
      <>
        <CourseNeeds needs={needs} />
        <Taken courses={courses} mover={mover} />
      </>
    );
  }
  const { required, others, checks } =
    kind === "one" ? { required: [], others: children, checks: [] } : arrange(children);
  return (
    <>
      <Singles requirements={required} mover={mover} />
      {others.length > 0 && (
        <div className={css.rows}>
          {others.map((child, i) => {
            const isYours = kind === "one" && courses.length > 0 && children[chosen ?? 0] === child;
            return (
              <Row
                key={child.id}
                // Options without a name of their own differ in what is in them.
                name={kind === "one" && !tidyTitle(child.title) ? t.option(i + 1) : nameOf(child)}
                note={isYours ? t.yours : undefined}
                plain={plain}
                // One click is enough to see what there is, unless that is a lot.
                open={isYours || others.length < 3}
                amounts={[child]}
              >
                <Body requirement={child} plain={plain} mover={mover} />
              </Row>
            );
          })}
        </div>
      )}
      <Checks checks={checks} plain={plain} open />
    </>
  );
}

function Checks({
  checks,
  plain,
  open,
}: {
  checks: readonly string[];
  plain?: boolean;
  open?: boolean;
}) {
  const t = useText(text);
  if (checks.length === 0) return null;
  return (
    <Row name={t.checks} plain={plain} open={open}>
      <ul className={css.checks}>
        {[...new Set(checks)].map((check) => (
          <li key={check}>{check}</li>
        ))}
      </ul>
    </Row>
  );
}
