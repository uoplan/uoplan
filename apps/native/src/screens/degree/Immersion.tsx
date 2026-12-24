import { immersionProgress } from "@uoplan/degree";
import type { TakenCourse } from "@uoplan/degree";
import { StyleSheet, View } from "react-native";
import { defineText, useText } from "../../state/text";
import { Bar } from "../../ui/Bar";
import { Card } from "../../ui/Card";
import { Heading, Words } from "../../ui/Words";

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
    tooMany: (codes) => `Trop de cours de langue, donc ceux-ci ne comptent pas : ${codes}.`,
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
    <Card>
      <Heading>{t.title}</Heading>
      {rows.map(([name, part]) => {
        const { courses, neededCourses } = all[part];
        const passed = done[part].courses;
        return (
          <View key={part} style={{ gap: 6 }}>
            <View style={styles.words}>
              <Words weight={600} style={{ flex: 1 }}>
                {name}
              </Words>
              <Words mute>{t.of(courses, neededCourses)}</Words>
            </View>
            <Bar share={passed / neededCourses} later={(courses - passed) / neededCourses} />
          </View>
        );
      })}
      <Words size={14} mute>
        {all.tooMany.length > 0 && `${t.tooMany(all.tooMany.join(", "))} `}
        {t.office}
      </Words>
    </Card>
  );
}

const styles = StyleSheet.create({ words: { flexDirection: "row", gap: 12 } });
