import { immersionProgress } from "@uoplan/degree";
import type { TakenCourse } from "@uoplan/degree";
import { defineText, useText } from "../../app/text.ts";
import { Bar } from "./Bar.tsx";
import css from "./Immersion.module.css";

const text = defineText({
  en: {
    title: "French immersion",
    total: "Courses taught in French",
    first: "Of these, at the 1000 level",
    upper: "Of these, at the 3000 or 4000 level",
    of: (n: number, total: number) => `${n} of ${total}`,
    tooMany: (codes: string) => `Too many language courses, so these do not count: ${codes}.`,
    office: "The immersion office has the final word.",
  },
  fr: {
    title: "Immersion en français",
    total: "Cours donnés en français",
    first: "Dont de niveau 1000",
    upper: "Dont de niveau 3000 ou 4000",
    of: (n, total) => `${n} sur ${total}`,
    tooMany: (codes) => `Trop de cours de langue : ceux-ci ne comptent pas : ${codes}.`,
    office: "Le bureau de l’immersion a le dernier mot.",
  },
});

export function Immersion({ taken, isNursing }: { taken: TakenCourse[]; isNursing: boolean }) {
  const t = useText(text);
  const all = immersionProgress(taken, isNursing);
  const done = immersionProgress(
    taken.filter((course) => course.status === "done"),
    isNursing,
  );
  const rows = [
    [t.total, "total"],
    [t.first, "firstYear"],
    [t.upper, "upperYears"],
  ] as const;
  return (
    <section className="card">
      <h2>{t.title}</h2>
      <ul className={css.rows}>
        {rows.map(([name, part]) => {
          const { courses, neededCourses } = all[part];
          const passed = done[part].courses;
          return (
            <li key={part}>
              <span className={css.name}>
                <b>{name}</b>
                <span className="mute">{t.of(courses, neededCourses)}</span>
              </span>
              <Bar done={passed} planned={courses - passed} total={neededCourses} />
            </li>
          );
        })}
      </ul>
      <p className="mute small">
        {all.tooMany.length > 0 && `${t.tooMany(all.tooMany.join(", "))} `}
        {t.office}
      </p>
    </section>
  );
}
