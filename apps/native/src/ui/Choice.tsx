import { Pressable, View } from "react-native";
import { useColors } from "../state/theme";
import { Words } from "./Words";

interface Props<T> {
  label: string;
  hideLabel?: boolean;
  /** Without it, all options are in one row. */
  columns?: number;
  options: readonly (readonly [value: T, label: string])[];
  value: T | readonly T[];
  onChoose: (value: T) => void;
}

/** A row of buttons where one, or with a list as `value` several, can be chosen. */
export function Choice<T extends string | number | boolean | undefined>({
  label,
  hideLabel,
  columns = 0,
  options,
  value,
  onChoose,
}: Props<T>) {
  const colors = useColors();
  const several = Array.isArray(value);
  return (
    <View accessibilityLabel={label} accessibilityRole={several ? undefined : "radiogroup"}>
      {!hideLabel && (
        <Words weight={600} style={{ marginBottom: 6 }}>
          {label}
        </Words>
      )}
      <View style={{ flexDirection: "row", flexWrap: columns ? "wrap" : "nowrap", gap: 6 }}>
        {options.map(([option, name]) => {
          const on = several ? value.includes(option) : value === option;
          return (
            <Pressable
              key={String(option)}
              accessibilityRole={several ? "checkbox" : "radio"}
              accessibilityState={{ checked: on }}
              onPress={() => onChoose(option)}
              style={({ pressed }) => ({
                // A little less than its part, for the gaps. An uneven last row stays in line.
                ...(columns ? { width: `${100 / columns - 1.5}%` } : { flex: 1 }),
                alignItems: "center",
                justifyContent: "center",
                minHeight: 44,
                paddingHorizontal: 4,
                borderWidth: 1,
                borderRadius: 12,
                borderColor: on ? "transparent" : colors.line,
                backgroundColor: on ? colors.soft : pressed ? colors.bg : undefined,
                transform: [{ scale: pressed ? 0.97 : 1 }],
              })}
            >
              <Words
                size={15}
                weight={600}
                line={1.2}
                center
                color={on ? colors.accent : undefined}
              >
                {name}
              </Words>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
