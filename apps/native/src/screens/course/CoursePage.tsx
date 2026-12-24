import { nameIn, number, termName, titleIn } from "@site/app/format";
import { listOf } from "@site/app/patterns";
import { normalizeCode } from "@uoplan/data";
import type { Course } from "@uoplan/data";
import { slugify } from "@uoplan/data/words";
import { router, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { Screen } from "../../frame/Screen";
import { school, useData, useLoaded } from "../../state/data";
import { openAddress, openSite } from "../../state/links";
import { defineText, plural, useLanguage, useText } from "../../state/text";
import { AddCourse } from "../../ui/AddCourse";
import { CourseText } from "../../ui/CourseText";
import { Failed, NotFound } from "../../ui/Failed";
import { Link } from "../../ui/Link";
import { Skeleton } from "../../ui/Skeleton";
import { Surveys } from "../../ui/Surveys";
import { Heading, Words } from "../../ui/Words";
import { BeforeCard } from "./BeforeCard";
import { GradesCard } from "./GradesCard";
import { SectionsCard } from "./SectionsCard";
import { TaughtBy } from "./TaughtBy";

const text = defineText({
  en: {
    credit: "credit",
    credits: "credits",
    offered: (terms: string) => `offered in ${terms}`,
    away: "not offered right now",
    retired: "no longer offered",
    compare: "Compare with another course",
    official: (name: string) => `See it on the ${name} site`,
  },
  fr: {
    credit: "crédit",
    credits: "crédits",
    offered: (terms) => `offert à la session ${terms.toLowerCase()}`,
    away: "non offert pour le moment",
    retired: "n’est plus offert",
    compare: "Comparer avec un autre cours",
    official: (name) => `Voir sur le site de ${name}`,
  },
});

export function CoursePage() {
  const { course: address } = useLocalSearchParams<{ course: string }>();
  const code = normalizeCode(address);
  const { value, failed, retry } = useLoaded(
    code,
    async (data) => (await data.anyCourse(code)) ?? null,
  );
  return (
    <Screen back>
      {failed ? (
        <Failed retry={retry} />
      ) : value === null ? (
        <NotFound />
      ) : value ? (
        <Loaded key={value.code} course={value} />
      ) : (
        <>
          {/* The code of the address is right nearly always, so it can already be shown. */}
          <Heading level={1}>{code}</Heading>
          <Skeleton height={96} />
          <Skeleton height={360} />
        </>
      )}
    </Screen>
  );
}

function Loaded({ course }: { course: Course }) {
  const t = useText(text);
  const language = useLanguage();
  const { value, failed, retry } = useLoaded(course.code, (data) => data.detail(course.code));
  const detail = value?.detail;
  return (
    <>
      <View style={{ gap: 6 }}>
        <Heading level={1}>{course.code}</Heading>
        <Words size={20} weight={600} line={1.25}>
          {titleIn(language, course)}
        </Words>
        <Facts course={course} />
      </View>
      {detail?.description && <CourseText>{detail.description}</CourseText>}
      {!detail && !failed && <Skeleton height={96} />}
      {!course.retired && <AddCourse large course={course} />}
      <View style={{ gap: 12, paddingVertical: 4 }}>
        <Link onPress={() => openSite(`/explore/compare/courses?ids=${slugify(course.code)}`)}>
          {t.compare}
        </Link>
        <Link onPress={() => openAddress(school.courseUrl(course.code))}>
          {t.official(school.shortName)}
        </Link>
      </View>
      {failed && <Failed retry={retry} />}
      {detail ? (
        <GradesCard course={course} rows={detail.grades} surveys={detail.surveys} />
      ) : (
        course.average > 0 && !failed && <Skeleton height={376} />
      )}
      {course.terms.length > 0 && <SectionsCard course={course} />}
      <BeforeCard course={course} wording={detail?.requires} precludes={detail?.precludes} />
      {value && <TaughtBy rows={value.detail.grades} people={value.people} />}
      {detail?.surveys && <Surveys rows={detail.surveys} />}
    </>
  );
}

/** "3 credits, Computer Science, offered in Fall 2026 and Winter 2027" */
function Facts({ course }: { course: Course }) {
  const t = useText(text);
  const language = useLanguage();
  const data = useData();
  const subject = data?.subjects.get(course.subject);
  const terms = course.terms.flatMap((id) => data?.term(id) ?? []);
  const names = terms.map((term) => termName(language, term));
  const { credits } = course;
  return (
    <Words mute>
      {credits > 0 &&
        `${number(language, credits, 2)} ${plural(language, credits, t.credit, t.credits)}, `}
      {subject && (
        <>
          <Link
            weight={400}
            onPress={() => router.navigate(`/explore?subject=${encodeURIComponent(subject.code)}`)}
          >
            {nameIn(language, subject)}
          </Link>
          {", "}
        </>
      )}
      {course.retired ? t.retired : names.length > 0 ? t.offered(listOf(language, names)) : t.away}
    </Words>
  );
}
