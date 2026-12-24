import { View } from "react-native";
import { Words } from "./Words";

/** Short values with their names in a line. Leaves out those without a value. */
export const Marks = ({ items }: { items: [label: string, value: string | false][] }) => (
  <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 14 }}>
    {items.map(
      ([label, value]) =>
        value && (
          <Words key={label} size={14} mute>
            {label}{" "}
            <Words size={14} weight={600}>
              {value}
            </Words>
          </Words>
        ),
    )}
  </View>
);

/** Large numbers side by side, each with what it is. */
export const Stats = ({ items }: { items: [label: string, value: string][] }) => (
  <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 12 }}>
    {items.map(
      ([label, value]) =>
        value !== "" && (
          <View key={label} style={{ width: "50%" }}>
            <Words size={24} weight={700} line={1.2}>
              {value}
            </Words>
            <Words size={14} mute>
              {label}
            </Words>
          </View>
        ),
    )}
  </View>
);
