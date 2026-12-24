import { dayName, time } from "@site/app/format";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { planner, usePlan } from "../../state/planner";
import { defineText, useLanguage, useText } from "../../state/text";
import { Button } from "../../ui/Button";
import { Choice } from "../../ui/Choice";
import { Field } from "../../ui/Field";
import { Heading, Words } from "../../ui/Words";
import { minutesOf } from "./clock";

const text = defineText({
  en: {
    blocked: "Blocked times",
    clear: "Clear all",
    how: "Press and hold a free spot in the week, then drag to block it.",
    unblock: "Unblock",
    block: "Block a time",
    day: "Day",
    from: "From",
    to: "To",
    add: "Block",
  },
  fr: {
    blocked: "Plages bloquées",
    clear: "Tout effacer",
    how: "Maintenez le doigt sur une partie libre de la semaine, puis glissez pour la bloquer.",
    unblock: "Débloquer",
    block: "Bloquer une plage",
    day: "Jour",
    from: "De",
    to: "À",
    add: "Bloquer",
  },
});

export function BlockedTimes() {
  const t = useText(text);
  const language = useLanguage();
  const { blocked } = usePlan();
  const [isAdding, setAdding] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <View style={styles.row}>
        <Heading level={3}>{t.blocked}</Heading>
        {blocked.length > 0 && (
          <Button look="quiet" title={t.clear} onPress={() => void planner.block([])} />
        )}
      </View>
      {blocked.length === 0 && (
        <Words size={14} mute>
          {t.how}
        </Words>
      )}
      {blocked.map((block, i) => {
        const when = `${dayName(language, block.day)}, ${time(block.start)}–${time(block.end)}`;
        return (
          // oxlint-disable-next-line react/no-array-index-key -- blocks have no identity
          <View key={i} style={styles.row}>
            <Words>{when}</Words>
            <Button
              iconOnly
              look="quiet"
              icon="close"
              title={`${t.unblock} ${when}`}
              onPress={() => void planner.block(blocked.filter((b) => b !== block))}
            />
          </View>
        );
      })}
      {isAdding ? (
        <NewBlock onDone={() => setAdding(false)} />
      ) : (
        <Button icon="plus" title={t.block} onPress={() => setAdding(true)} />
      )}
    </View>
  );
}

function NewBlock({ onDone }: { onDone: () => void }) {
  const t = useText(text);
  const language = useLanguage();
  const { blocked } = usePlan();
  const [day, setDay] = useState(0);
  const [from, setFrom] = useState("12:00");
  const [to, setTo] = useState("13:00");
  const [start, end] = [minutesOf(from), minutesOf(to)];
  const isRight = start !== null && end !== null && start < end;
  return (
    <View style={{ gap: 12 }}>
      <Choice
        label={t.day}
        options={[0, 1, 2, 3, 4].map((d) => [d, dayName(language, d, "short")] as const)}
        value={day}
        onChoose={setDay}
      />
      <View style={styles.fields}>
        <Field
          label={t.from}
          value={from}
          onChangeText={setFrom}
          keyboardType="numbers-and-punctuation"
        />
        <Field
          label={t.to}
          value={to}
          onChangeText={setTo}
          keyboardType="numbers-and-punctuation"
        />
        <Button
          title={t.add}
          disabled={!isRight}
          onPress={() => {
            if (isRight) void planner.block([...blocked, { day, start, end }]);
            onDone();
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 44,
  },
  fields: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
});
