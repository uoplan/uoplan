import { rating } from "@site/app/format";
import { patternText } from "@site/app/patterns";
import { sectionTimes } from "@site/app/sections";
import type { People, Section } from "@uoplan/data/schema";
import { termOf } from "@uoplan/data/term";
import { patternOf } from "@uoplan/planner";
import { StyleSheet, View } from "react-native";
import { useTerm } from "../../state/planner";
import { defineText, useLanguage, useText } from "../../state/text";
import { Status } from "../../ui/Status";
import { Words } from "../../ui/Words";

const text = defineText({
  en: { usually: "Often taught by" },
  fr: { usually: "Souvent donné par" },
});

interface Props {
  code: string;
  section: Section;
  people: People;
  /** What kind of class it is, where that is not clear. */
  name?: string;
  note?: string;
  /** For a section that cannot be taken. */
  mute?: boolean;
}

/** When a section meets, then who teaches it. */
export function SectionDetails({ code, section, people, name, note, mute }: Props) {
  const t = useText(text);
  const language = useLanguage();
  const term = useTerm();
  const [first] = section.meetings;
  const often = term && first ? patternText(language, patternOf(termOf(term, code), first)) : "";
  const professors = (section.professors ?? section.likely ?? []).map((ref) => {
    const [who, stars] = people[ref] ?? [""];
    return stars ? `${who} ${rating(language, stars)}/5` : who;
  });
  return (
    <View style={{ flex: 1 }}>
      {name && (
        <Words size={15} mute>
          {name} {section.id}
        </Words>
      )}
      <View style={styles.when}>
        <Words weight={600} mute={mute} style={{ flexShrink: 1 }}>
          {[sectionTimes(language, section), often].filter(Boolean).join(", ")}
        </Words>
        {!name && (
          <Words size={14} mute>
            {section.id}
          </Words>
        )}
        {section.status && <Status status={section.status} />}
      </View>
      {section.topic && (
        <Words size={15} mute>
          {section.topic}
        </Words>
      )}
      {professors.length > 0 && (
        <Words size={15} mute>
          {!section.professors && `${t.usually} `}
          {professors.join(", ")}
        </Words>
      )}
      {section.note && (
        <Words size={14} mute numberOfLines={3}>
          {section.note}
        </Words>
      )}
      {note ? <Words size={15}>{note}</Words> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  when: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 8 },
});
