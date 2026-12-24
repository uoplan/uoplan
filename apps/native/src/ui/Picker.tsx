import { Pressable, StyleSheet } from "react-native";
import { closeSheet, openSheet } from "../state/overlay";
import { useColors } from "../state/theme";
import { Icon } from "./Icon";
import { Row } from "./Row";
import { Sheet } from "./Sheet";
import { Heading, Words } from "./Words";

interface Props<T> {
  /** What is chosen here. Also the title of the list. */
  label: string;
  options: readonly (readonly [value: T, name: string])[];
  value: T;
  onChoose: (value: T) => void;
  /**
   * - `title`: the name of the page is what can be changed
   * - `field`: like a field in a form
   */
  look?: "title" | "field";
}

/** Shows what is chosen, and opens a list of everything else. */
export function Picker<T>({ label, options, value, onChoose, look }: Props<T>) {
  const colors = useColors();
  const name = options.find(([option]) => option === value)?.[1] ?? "";
  const list = () => (
    <Sheet title={label}>
      {options.map(([option, title], i) => (
        <Row
          // oxlint-disable-next-line react/no-array-index-key -- the list never changes
          key={i}
          title={title}
          action={option === value ? "check" : undefined}
          onPress={() => {
            closeSheet();
            onChoose(option);
          }}
        />
      ))}
    </Sheet>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${name}`}
      onPress={() => openSheet(list())}
      style={[styles.picker, look === "field" && [styles.field, { borderColor: colors.line }]]}
    >
      {look === "title" ? (
        <Heading level={1} size={24}>
          {name}
        </Heading>
      ) : (
        <Words weight={look ? 400 : 600} color={look ? undefined : colors.accent}>
          {name}
        </Words>
      )}
      <Icon name="down" size={16} color={colors.mute} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  picker: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44 },
  field: {
    justifyContent: "space-between",
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 12,
  },
});
