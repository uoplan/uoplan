import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { NotFound } from "../../app/Failed.tsx";
import { Courses } from "./Courses.tsx";
import { Professors } from "./Professors.tsx";
import { Subjects } from "./Subjects.tsx";
import { idsOf, whatOf } from "./what.ts";

export function Compare() {
  const what = whatOf(useParams({ from: "/explore/compare/$what" }).what);
  const ids = idsOf(useSearch({ from: "/explore/compare/$what" }).ids);
  const navigate = useNavigate();
  if (!what) return <NotFound />;
  const onChange = (next: string[]) =>
    void navigate({
      to: "/explore/compare/$what",
      params: { what },
      search: { ids: next.join(",") || undefined },
      replace: true,
      resetScroll: false,
    });
  if (what === "courses") return <Courses ids={ids} onChange={onChange} />;
  if (what === "professors") return <Professors ids={ids} onChange={onChange} />;
  return <Subjects key={what} kind={what} ids={ids} onChange={onChange} />;
}
