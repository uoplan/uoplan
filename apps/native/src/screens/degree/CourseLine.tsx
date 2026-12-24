import { codeIn } from "@site/app/degree";
import { titleIn } from "@site/app/format";
import type { CourseStatus } from "@uoplan/degree";
import { parseCode } from "@uoplan/data";
import { Fragment } from "react";
import { StyleSheet, View } from "react-native";
import { useData } from "../../state/data";
import { openCourse } from "../../state/links";
import { usePlanner } from "../../state/planner";
import { defineText, useLanguage, useText } from "../../state/text";
import { useColors } from "../../state/theme";
import { Button } from "../../ui/Button";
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

interface Props {
  /** Several when one of them is enough. */
  codes: readonly string[];
  status?: CourseStatus;
  onMove?: (code: string) => void;
}

export function CourseLine({ codes: listed, status, onMove }: Props) {
  const t = useText(text);
  const { mute } = useColors();
  const data = useData();
  const language = useLanguage();
  const wanted = usePlanner((s) => s.preferences.language) ?? language;
  // What was taken keeps its code. What is left is shown in the student's language.
  const codes =
    status || !data ? listed : [...new Set(listed.map((code) => codeIn(data, code, wanted)))];
  const [first] = codes;
  const course = codes.length === 1 && data?.course(first);
  const title = course && titleIn(language, course);
  return (
    <View style={styles.line}>
      {status && <Icon name={status === "done" ? "check" : "calendar"} size={16} color={mute} />}
      <Words style={{ flex: 1 }}>
        {codes.map((code, i) => (
          <Fragment key={code}>
            {i > 0 && ` ${t.or} `}
            <CourseLink code={code} />
          </Fragment>
        ))}
        {title && <Words mute> {title}</Words>}
      </Words>
      {status && (
        <Words size={14} mute>
          {t[status]}
        </Words>
      )}
      {status && onMove && (
        <Button
          iconOnly
          look="quiet"
          icon="swap"
          title={t.move(first)}
          onPress={() => onMove(first)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  line: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    paddingVertical: 6,
  },
});
