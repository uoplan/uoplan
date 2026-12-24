import { titleIn } from "@site/app/format";
import { listOf } from "@site/app/patterns";
import type { Course } from "@uoplan/data";
import { useState } from "react";
import { closeSheet } from "../../state/overlay";
import { planner, usePlan } from "../../state/planner";
import { useSuggestions } from "@site/app/suggestions";
import { defineText, useLanguage, useText } from "../../state/text";
import { useCourseColors } from "../../state/theme";
import { useLoaded } from "../../state/data";
import { CourseSearch } from "../../ui/CourseSearch";
import { Row } from "../../ui/Row";
import { Sheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { Words } from "../../ui/Words";

const text = defineText({
  en: {
    title: (code: string) => `Swap ${code}`,
    search: "Search all courses",
    stays: "Nothing else moves",
    moves: (courses: string) => `Moves ${courses}`,
    no: "Doesn’t fit",
  },
  fr: {
    title: (code) => `Remplacer ${code}`,
    search: "Chercher un cours",
    stays: "Rien d’autre ne bouge",
    moves: (courses) => `Déplace ${courses}`,
    no: "N’entre pas",
  },
});

/** Courses to take instead of one, and what each would move. */
export function SwapSheet({ code }: { code: string }) {
  const t = useText(text);
  const language = useLanguage();
  const [, green] = useCourseColors()(1);
  const plan = usePlan();
  const { list } = useSuggestions();
  const [found, setFound] = useState<Course[]>([]);
  const options = list && [...found, ...list.filter((c) => !found.includes(c))].slice(0, 8);
  const codes = options?.map((c) => c.code) ?? [];
  const { value: fits } = useLoaded(`${code} ${codes.join()}`, () =>
    planner.fitting(codes, { instead: code, allowMoves: true }),
  );
  return (
    <Sheet
      tall
      title={t.title(code)}
      sub={titleIn(language, plan.snapshots[code] ?? { title: "" })}
    >
      <CourseSearch
        placeholder={t.search}
        except={plan.courses}
        onPick={(course) => setFound([course, ...found.filter((c) => c !== course)])}
      />
      {options?.map((course) => {
        const fit = fits?.find((f) => f.course === course.code);
        const free = fit?.moves.length === 0;
        return (
          <Row
            key={course.code}
            title={course.code}
            sub={titleIn(language, course)}
            action="swap"
            disabled={fits && !fit}
            onPress={() => {
              void planner.exchange(code, course.code);
              closeSheet();
            }}
          >
            {fits ? (
              <Words size={14} weight={600} mute={!free} color={free ? green : undefined}>
                {!fit ? t.no : free ? t.stays : t.moves(listOf(language, fit.moves))}
              </Words>
            ) : (
              <Skeleton width={130} height={19} />
            )}
          </Row>
        );
      }) ?? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} height={82} />)}
    </Sheet>
  );
}
