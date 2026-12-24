import type { Problem } from "@uoplan/planner";
import { planner, usePlanner, useTerm } from "../../app/planner.ts";
import { explainProblem } from "../../app/problem.ts";
import { useLanguage } from "../../app/text.ts";
import { Button } from "../../ui/Button.tsx";
import css from "./NoFit.module.css";

/** Why there is no timetable, and the smallest changes that would make one. */
export function NoFit({ problem }: { problem: Problem }) {
  const language = useLanguage();
  const term = useTerm();
  const preferences = usePlanner((s) => s.preferences);
  const { reasons, fixes, label } = explainProblem(language, problem, preferences, term);
  return (
    <div className={css.place}>
      <div role="alert" className={css.note}>
        {reasons.map((reason) => (
          <p key={reason}>{reason}</p>
        ))}
        {label && <small>{label}</small>}
        {fixes.length > 0 && (
          <div className={css.fixes}>
            {fixes.map(({ title, rules, courses }) => (
              <Button
                key={title}
                onClick={() =>
                  void (rules ? planner.allow(rules) : planner.remove(...(courses ?? [])))
                }
              >
                {title}
              </Button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
