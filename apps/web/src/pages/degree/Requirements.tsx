import type { Requirement } from "@uoplan/degree";
import { number } from "../../app/format.ts";
import { defineText, plural, useLanguage, useText } from "../../app/text.ts";
import { Icon } from "../../ui/Icon.tsx";
import { AmountRing } from "./AmountRing.tsx";
import { CourseLine } from "./CourseLine.tsx";
import type { Mover } from "./CourseLine.tsx";
import { CourseNeeds } from "./CourseNeeds.tsx";
import css from "./Requirements.module.css";
import { arrange, singleCourses, tidyTitle } from "./requirementText.ts";

const text = defineText({
  en: {
    of: (done: string, total: string) => `${done} of ${total}`,
    ofCredits: (done: string, total: string) => `${done} of ${total} credits`,
    credit: "credit",
    credits: "credits",
    required: "Required courses",
    list: "Courses from a list",
    electives: "Electives",
    oneOf: "One of these options",
    part: "More requirements",
    checks: "Check these yourself",
    yours: "Fits your courses best",
  },
  fr: {
    of: (done, total) => `${done} sur ${total}`,
    ofCredits: (done, total) => `${done} crédits sur ${total}`,
    credit: "crédit",
    credits: "crédits",
    required: "Cours obligatoires",
    list: "Cours à choisir dans une liste",
    electives: "Cours au choix",
    oneOf: "Une de ces options",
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

/** One row per requirement, which opens to show the courses. */
export function Requirements({ requirements, plain, open, mover }: Props) {
  const t = useText(text);
  const nameOf = useRequirementName();
  const { required, others, checks } = arrange(requirements);
  const body = { plain, mover };
  return (
    <>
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
          <Body requirement={requirement} {...body} />
        </Row>
      ))}
      <Checks checks={checks} />
    </>
  );
}

const sum = (amounts: readonly Requirement[], part: "credits" | "done" | "planned") =>
  amounts.reduce((all, amount) => all + amount[part], 0);

function Row({
  name,
  plain,
  open,
  amounts,
  children,
}: {
  name: string;
  plain?: boolean;
  open?: boolean;
  amounts: readonly Requirement[];
  children: React.ReactNode;
}) {
  const isComplete = !plain && amounts.every((amount) => amount.complete);
  return (
    <details className={css.row} open={open} data-complete={isComplete || undefined}>
      <summary>
        {!plain && (
          <AmountRing
            done={sum(amounts, "done")}
            planned={sum(amounts, "planned")}
            total={sum(amounts, "credits")}
            complete={isComplete}
          />
        )}
        <span className="grow">
          <span className={css.name}>{name}</span>
          <Amount amounts={amounts} plain={plain} long />
        </span>
        <Icon name="down" size={16} />
      </summary>
      <div className={css.body}>{children}</div>
    </details>
  );
}

interface AmountProps {
  amounts: readonly Requirement[];
  plain?: boolean;
  /** Says that these are credits. */
  long?: boolean;
}

function Amount({ amounts, plain, long }: AmountProps) {
  const t = useText(text);
  const language = useLanguage();
  const show = (credits: number) => number(language, credits, 2);
  const total = sum(amounts, "credits");
  if (total === 0) return null;
  const covered = sum(amounts, "done") + sum(amounts, "planned");
  return (
    <span className={css.amount}>
      {plain
        ? `${show(total)} ${plural(language, total, t.credit, t.credits)}`
        : (long ? t.ofCredits : t.of)(show(covered), show(total))}
    </span>
  );
}

function Singles({ requirements, mover }: { requirements: readonly Requirement[]; mover?: Mover }) {
  return (
    <ul className={css.courses}>
      {requirements.map((requirement) => {
        const [taken] = requirement.courses;
        return (
          <CourseLine
            key={requirement.id}
            codes={taken ? [taken.code] : (singleCourses(requirement) ?? [])}
            status={taken?.status}
            mover={mover}
          />
        );
      })}
    </ul>
  );
}

type BodyProps = Omit<Props, "requirements" | "open"> & { requirement: Requirement };

function Body({ requirement, plain, mover }: BodyProps) {
  const t = useText(text);
  const { kind, courses, needs, children, chosen } = requirement;
  if (kind === "courses") {
    return (
      <>
        {courses.length > 0 && (
          <ul className={css.courses}>
            {courses.map(({ code, status }, i) => (
              <CourseLine key={`${code} ${i}`} codes={[code]} status={status} mover={mover} />
            ))}
          </ul>
        )}
        <CourseNeeds needs={needs} />
      </>
    );
  }
  if (kind === "one") {
    return children.map((child, i) => (
      <Part
        key={child.id}
        requirement={child}
        plain={plain}
        mover={mover}
        note={i === chosen && courses.length > 0 ? t.yours : undefined}
      />
    ));
  }
  const { required, others, checks } = arrange(children);
  return (
    <>
      {required.length > 0 && <Singles requirements={required} mover={mover} />}
      {others.map((child) => (
        <Part key={child.id} requirement={child} plain={plain} mover={mover} />
      ))}
      <Checks checks={checks} />
    </>
  );
}

function Part({ requirement, note, ...rest }: BodyProps & { note?: string }) {
  const nameOf = useRequirementName();
  return (
    <section className={css.part}>
      <h4 className={css.head}>
        <span className="grow">
          {nameOf(requirement)}
          {note && <span className={css.note}>{note}</span>}
        </span>
        <Amount amounts={[requirement]} plain={rest.plain} />
      </h4>
      <Body requirement={requirement} {...rest} />
    </section>
  );
}

function Checks({ checks }: { checks: readonly string[] }) {
  const t = useText(text);
  if (checks.length === 0) return null;
  return (
    <div className={css.checks}>
      <h4>{t.checks}</h4>
      <ul>
        {[...new Set(checks)].map((check) => (
          <li key={check}>{check}</li>
        ))}
      </ul>
    </div>
  );
}
