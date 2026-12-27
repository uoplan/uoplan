import { planner, usePlan } from "../../app/planner.ts";
import { defineText, useText } from "../../app/text.ts";
import { CourseSearch } from "../../ui/CourseSearch.tsx";
import { QuickToggles } from "./Board.tsx";
import css from "./PhoneCourses.module.css";
import { openSide } from "./side.ts";
import { FillButton, Suggestions } from "./Sidebar.tsx";

const text = defineText({ en: { add: "Add a course" }, fr: { add: "Ajouter un cours" } });

/** On a phone, what the sidebar holds goes below the week. */
export function PhoneCourses() {
  const t = useText(text);
  const { courses, colors } = usePlan();
  return (
    <section className={`${css.section} phone-only`}>
      <div className={css.toggles}>
        <QuickToggles />
      </div>
      <div className={css.courses}>
        {courses.map((code) => (
          <button
            key={code}
            type="button"
            className={`color-${colors[code]}`}
            onClick={() => openSide({ show: "course", code })}
          >
            {code}
          </button>
        ))}
      </div>
      <CourseSearch
        above
        placeholder={t.add}
        except={courses}
        onPick={(course) => void planner.add(course.code)}
      />
      <Suggestions count={3} />
      <div className={css.fill}>
        <FillButton />
      </div>
    </section>
  );
}
