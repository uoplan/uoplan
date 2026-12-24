/** The courses of a requirement: what is left to take, and what was taken. */

import { codeIn } from "@site/app/degree";
import { titleIn } from "@site/app/format";
import { parseCode } from "@uoplan/data";
import type { CourseCode } from "@uoplan/data/schema";
import type { CourseStatus } from "@uoplan/degree";
import { Fragment } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useData } from "../../state/data";
import { openCourse } from "../../state/links";
import { usePlanner } from "../../state/planner";
import { defineText, useLanguage, useText } from "../../state/text";
import { useColors } from "../../state/theme";
import { Icon } from "../../ui/Icon";
import { Link } from "../../ui/Link";
import { Words } from "../../ui/Words";

const text = defineText({
  en: {
    done: "Done",
    planned: "Planned",
    or: "or",
    move: (code: string) => `Count ${code} toward something else`,
  },
  fr: {
    done: "Réussi",
    planned: "Prévu",
    or: "ou",
    move: (code) => `Compter ${code} ailleurs`,
  },
});

/** Credits a transcript gives without a course ("OPT 1XXX") have no page. */
export const CourseLink = ({ code, color }: { code: string; color?: string }) =>
  parseCode(code) ? (
    <Link {...(color && { color })} onPress={() => openCourse(code)}>
      {code}
    </Link>
  ) : (
    <Words weight={600} color={color}>
      {code}
    </Words>
  );

/** Each is a course, or several of which one is enough. */
export function ToTake({ choices }: { choices: readonly (readonly CourseCode[])[] }) {
  const t = useText(text);
  const { bg, ink, line, panel } = useColors();
  const data = useData();
  const language = useLanguage();
  const wanted = usePlanner((s) => s.preferences.language) ?? language;
  if (choices.length === 0) return null;
  const inWanted = (code: CourseCode) => (data ? codeIn(data, code, wanted) : code);
  const shown = choices.map((codes) => [...new Set(codes.map(inWanted))]);
  return (
    <View style={{ gap: 6 }}>
      {shown.map((codes) => {
        const [first] = codes;
        if (codes.length > 1 || !parseCode(first)) {
          return (
            <View key={codes.join()} style={[styles.tile, { borderColor: line }]}>
              <Words>
                {codes.map((code, i) => (
                  <Fragment key={code}>
                    {i > 0 && ` ${t.or} `}
                    <CourseLink code={code} color={ink} />
                  </Fragment>
                ))}
              </Words>
            </View>
          );
        }
        return (
          <Pressable
            key={first}
            accessibilityRole="link"
            onPress={() => openCourse(first)}
            style={({ pressed }) => [
              styles.tile,
              { borderColor: line, backgroundColor: pressed ? bg : panel },
            ]}
          >
            <Words weight={600}>{first}</Words>
            <Words size={14} mute numberOfLines={1}>
              {titleIn(language, data?.course(first) ?? { title: "" })}
            </Words>
          </Pressable>
        );
      })}
    </View>
  );
}

interface TakenProps {
  courses: readonly { code: CourseCode; status?: CourseStatus }[];
  onMove: (code: string) => void;
}

/** Passed or planned: only the codes, as nothing has to be done about them. */
export function Taken({ courses, onMove }: TakenProps) {
  const t = useText(text);
  const { bg, ink, mute, soft } = useColors();
  if (courses.length === 0) return null;
  return (
    <View style={styles.taken}>
      {courses.map(({ code, status = "done" }, i) => {
        const color = status === "done" ? mute : ink;
        return (
          <Pressable
            key={`${code} ${i}`}
            accessibilityRole="button"
            accessibilityLabel={`${code}, ${t[status]}. ${t.move(code)}`}
            onPress={() => onMove(code)}
            style={({ pressed }) => [
              styles.chip,
              {
                backgroundColor: status === "done" ? bg : soft,
                transform: [{ scale: pressed ? 0.96 : 1 }],
              },
            ]}
          >
            <Icon name={status === "done" ? "check" : "calendar"} size={15} color={color} />
            <Words size={15} color={color}>
              {code}
            </Words>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    justifyContent: "center",
    minHeight: 54,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 12,
  },
  taken: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    paddingLeft: 10,
    paddingRight: 13,
    borderRadius: 12,
  },
});
