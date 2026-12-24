import { nameIn } from "@site/app/format";
import { useSuggestions } from "@site/app/suggestions";
import type { SchoolData } from "@uoplan/data";
import type { Faculty, Subject } from "@uoplan/data/schema";
import { useState } from "react";
import { Pressable, StyleSheet } from "react-native";
import { defineText, useLanguage, useText } from "../../state/text";
import { useColors } from "../../state/theme";
import { Card } from "../../ui/Card";
import { Skeleton } from "../../ui/Skeleton";
import { Heading, Words } from "../../ui/Words";
import { CourseList } from "./CourseList";

const text = defineText({
  en: {
    needed: "Next for your degree",
    popular: "Popular courses",
    browse: "Browse by faculty",
    all: (count: number) => `All ${count} subjects`,
  },
  fr: {
    needed: "À suivre pour votre diplôme",
    popular: "Cours populaires",
    browse: "Parcourir par faculté",
    all: (count) => `Les ${count} matières`,
  },
});

interface Props {
  data: SchoolData | undefined;
  onSubject: (code: string) => void;
}

/** Before anything is searched: courses to start with, then every faculty. */
export function Browse({ data, onSubject }: Props) {
  const t = useText(text);
  const { list, forDegree } = useSuggestions();
  const subjectsOf = (faculty: number) =>
    (data?.index.subjects ?? [])
      .filter((s) => s.faculty === faculty && s.courses.length > 0)
      // The largest are what most people look for.
      .sort((a, b) => b.courses.length - a.courses.length);
  return (
    <>
      {list?.length !== 0 && <Heading>{forDegree ? t.needed : t.popular}</Heading>}
      {list ? (
        list.length > 0 && <CourseList courses={list.slice(0, 6)} />
      ) : (
        <Skeleton height={456} />
      )}
      <Heading style={{ marginTop: 8 }}>{t.browse}</Heading>
      {data?.index.faculties.map((faculty, i) => (
        <FacultyCard
          key={faculty.slug}
          faculty={faculty}
          subjects={subjectsOf(i)}
          onSubject={onSubject}
        />
      )) ?? <Skeleton height={600} />}
    </>
  );
}

const SHOWN = 5;

interface FacultyProps {
  faculty: Faculty;
  subjects: readonly Subject[];
  onSubject: Props["onSubject"];
}

function FacultyCard({ faculty, subjects, onSubject }: FacultyProps) {
  const t = useText(text);
  const language = useLanguage();
  const { accent } = useColors();
  const [showsAll, setShowsAll] = useState(false);
  if (subjects.length === 0) return null;
  return (
    <Card style={{ gap: 0 }}>
      <Heading level={3} size={17}>
        {nameIn(language, faculty)}
      </Heading>
      {subjects.slice(0, showsAll ? undefined : SHOWN).map((subject) => (
        <Pressable
          key={subject.code}
          accessibilityRole="button"
          style={styles.subject}
          onPress={() => onSubject(subject.code)}
        >
          <Words style={{ flex: 1 }}>{nameIn(language, subject)}</Words>
          {/* Two subjects can have the same name. */}
          <Words size={14} mute>
            {subject.code}
          </Words>
        </Pressable>
      ))}
      {!showsAll && subjects.length > SHOWN && (
        <Pressable
          accessibilityRole="button"
          style={styles.subject}
          onPress={() => setShowsAll(true)}
        >
          <Words weight={600} color={accent}>
            {t.all(subjects.length)}
          </Words>
        </Pressable>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  subject: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 },
});
