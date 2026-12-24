import { date } from "@site/app/format";
import { daysUntil, isOver } from "@site/pages/dates/entries";
import type { Entry } from "@site/pages/dates/entries";
import type { IsoDate } from "@uoplan/data/schema";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { defineText, useLanguage, useText } from "../../state/text";
import { useColors } from "../../state/theme";
import { Link } from "../../ui/Link";
import { Words } from "../../ui/Words";

const text = defineText({
  en: {
    until: (day: string) => `until ${day}`,
    now: "Now",
    today: "Today",
    tomorrow: "Tomorrow",
    inDays: (n: number) => `In ${n} days`,
    more: "Show more",
    less: "Show less",
  },
  fr: {
    until: (day) => `jusqu’au ${day}`,
    now: "En cours",
    today: "Aujourd’hui",
    tomorrow: "Demain",
    inDays: (n) => `Dans ${n} jours`,
    more: "Afficher plus",
    less: "Afficher moins",
  },
});

/** Longer explanations than this, in characters, start folded. */
const LONG = 190;

interface Props {
  entry: Entry;
  /** Today. */
  day: IsoDate;
  /** The next one to come. */
  next: boolean;
}

export function DateRow({ entry, day, next }: Props) {
  const { from, to, title, detail } = entry;
  const t = useText(text);
  const language = useLanguage();
  const { accent, onAccent, panel, soft } = useColors();
  const [isOpen, setOpen] = useState(false);
  const over = from !== undefined && isOver(entry, day);
  const isRunning = !over && from !== undefined && from < day;
  const dayColor = next ? onAccent : isRunning ? accent : undefined;
  const days = from ? daysUntil(day, from) : 0;
  const wait = days === 0 ? t.today : days === 1 ? t.tomorrow : t.inDays(days);
  const when = [
    from && date(language, from, { weekday: "long" }),
    to && to !== from && t.until(date(language, to, { month: "long", day: "numeric" })),
  ];
  const isLong = detail.length > LONG;
  return (
    <View style={[styles.row, next && { backgroundColor: soft }, over && { opacity: 0.65 }]}>
      {from && (
        <View
          style={[
            styles.day,
            isRunning && { backgroundColor: soft },
            next && { backgroundColor: accent },
          ]}
        >
          <Words size={22} weight={700} line={1.1} color={dayColor}>
            {Number(from.slice(8))}
          </Words>
          <Words size={14} mute color={next ? onAccent : undefined}>
            {date(language, from, { month: "short" })}
          </Words>
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Words size={next ? 18 : 16} weight={next ? 700 : 600}>
          {title}
        </Words>
        {from && (
          <Words size={15} mute>
            {when.filter(Boolean).join(", ")}
          </Words>
        )}
        {detail !== "" && (
          <Words size={15} mute numberOfLines={isLong && !isOpen ? 3 : undefined}>
            {detail}
          </Words>
        )}
        {isLong && (
          <Link size={15} style={{ paddingVertical: 8 }} onPress={() => setOpen(!isOpen)}>
            {isOpen ? t.less : t.more}
          </Link>
        )}
        {(next || isRunning) && (
          <Words
            size={15}
            weight={600}
            color={accent}
            style={next && [styles.wait, { backgroundColor: panel }]}
          >
            {next ? wait : t.now}
          </Words>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  day: { alignItems: "center", width: 48, paddingVertical: 8, borderRadius: 14 },
  wait: {
    alignSelf: "flex-start",
    overflow: "hidden",
    marginTop: 8,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
});
