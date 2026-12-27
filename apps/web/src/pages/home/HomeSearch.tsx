import { useNavigate, useRouter } from "@tanstack/react-router";
import { courseSlug } from "@uoplan/data/words";
import { useEffect, useState } from "react";
import { defineText, useText } from "../../app/text.ts";
import { CourseSearch } from "../../ui/CourseSearch.tsx";
import { Icon } from "../../ui/Icon.tsx";
import css from "./HomeSearch.module.css";

/** On a phone the keyboard would cover half of the page. */
const hasMouse = matchMedia("(hover: hover)").matches;

const text = defineText({
  en: {
    placeholder: "Course code or name",
    search: "Search",
    add: "Add",
    toSearch: "Add to your timetable. Change to searching",
    toAdd: "Search courses. Change to adding to your timetable",
  },
  fr: {
    placeholder: "Code ou nom du cours",
    search: "Chercher",
    add: "Ajouter",
    toSearch: "Ajouter à votre horaire. Passer à la recherche",
    toAdd: "Chercher des cours. Passer à l’ajout à votre horaire",
  },
});

interface Props {
  /** Those in the timetable, not offered again. */
  courses: readonly string[];
  onAdd: (course: { code: string }) => void;
}

/** Opens the course that is picked, or adds it to the timetable: the pill says which. */
export function HomeSearch({ courses, onAdd }: Props) {
  const t = useText(text);
  const navigate = useNavigate();
  usePagesReady();
  const [isAdding, setAdding] = useState(false);
  const label = isAdding ? t.toSearch : t.toAdd;
  return (
    <CourseSearch
      large
      leaves
      autoFocus={hasMouse}
      placeholder={t.placeholder}
      anyTerm={!isAdding}
      except={isAdding ? courses : []}
      icon={isAdding ? "plus" : "right"}
      before={
        <button
          type="button"
          className={`${css.mode} ${isAdding ? "color-1" : "color-0"}`}
          aria-label={label}
          title={label}
          // What is typed keeps the focus, and its list stays open.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setAdding(!isAdding)}
        >
          {isAdding ? t.add : t.search}
          <Icon name="swap" size={16} />
        </button>
      }
      onPick={(course) => {
        if (isAdding) onAdd(course);
        else {
          void navigate({
            to: "/explore/course/$course",
            params: { course: courseSlug(course.code) },
          });
        }
      }}
    />
  );
}

/** Loads the code of both pages it leads to, so that they open at once. */
function usePagesReady(): void {
  const router = useRouter();
  useEffect(() => {
    for (const path of ["/explore/course/$course", "/schedule"] as const) {
      // It is tried again when the page opens, which also says so when it fails.
      router.loadRouteChunk(router.routesByPath[path])?.catch(() => {});
    }
  }, [router]);
}
