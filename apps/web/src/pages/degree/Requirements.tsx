import type { Requirement } from "@uoplan/degree";
import { number } from "../../app/format.ts";
import { defineText, plural, useLanguage, useText } from "../../app/text.ts";
import { Icon } from "../../ui/Icon.tsx";
import { Bar } from "./Bar.tsx";
import { CourseLine } from "./CourseLine.tsx";
import { CourseNeeds } from "./CourseNeeds.tsx";
import css from "./Requirements.module.css";
import { arrange, singleCourses, tidyTitle } from "./requirementText.ts";

const text = defineText({
  en: {
    of: (done: string, total: string) => `${done} of ${total}`,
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
  onMove?: (code: string) => void;
}

/** One row per requirement, which opens to show the courses. */
export function Requirements({ requirements, plain, open, onMove }: Props) {
  const t = useText(text);
  const nameOf = useRequirementName();
  const { required, others, checks } = arrange(requirements);
  const body = { plain, onMove };
  return (
    <>
      {required.length > 0 && (
        <Row name={t.required} plain={plain} open={open} amounts={required}>
          <Singles requirements={required} onMove={onMove} />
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
        <span className={css.head}>
          {isComplete && <Icon name="check" />}
          <span className="grow">{name}</span>
          <Amount amounts={amounts} plain={plain} />
          <Icon name="down" size={16} />
        </span>
        {!plain && (
          <Bar
            done={sum(amounts, "done")}
            planned={sum(amounts, "planned")}
            total={sum(amounts, "credits")}
          />
        )}
      </summary>
      <div className={css.body}>{children}</div>
    </details>
  );
}

function Amount({ amounts, plain }: { amounts: readonly Requirement[]; plain?: boolean }) {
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
        : t.of(show(covered), show(total))}
    </span>
  );
}

function Singles({
  requirements,
  onMove,
}: {
  requirements: readonly Requirement[];
  onMove?: (code: string) => void;
}) {
  return (
    <ul className={css.courses}>
      {requirements.map((requirement) => {
        const [taken] = requirement.courses;
        return (
          <CourseLine
            key={requirement.id}
            codes={taken ? [taken.code] : (singleCourses(requirement) ?? [])}
            status={taken?.status}
            onMove={onMove}
          />
        );
      })}
    </ul>
  );
}

type BodyProps = Omit<Props, "requirements" | "open"> & { requirement: Requirement };

function Body({ requirement, plain, onMove }: BodyProps) {
  const t = useText(text);
  const { kind, courses, needs, children, chosen } = requirement;
  if (kind === "courses") {
    return (
      <>
        {courses.length > 0 && (
          <ul className={css.courses}>
            {courses.map(({ code, status }, i) => (
              <CourseLine key={`${code} ${i}`} codes={[code]} status={status} onMove={onMove} />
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
        onMove={onMove}
        note={i === chosen && courses.length > 0 ? t.yours : undefined}
      />
    ));
  }
  const { required, others, checks } = arrange(children);
  return (
    <>
      {required.length > 0 && <Singles requirements={required} onMove={onMove} />}
      {others.map((child) => (
        <Part key={child.id} requirement={child} plain={plain} onMove={onMove} />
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
