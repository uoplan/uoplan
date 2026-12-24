import { StyleSheet, TextInput, View } from "react-native";
import type { TextInputProps } from "react-native";
import { useColors } from "../state/theme";
import { font, Words } from "./Words";

/** A small field with its name above it. */
export function Field({ label, ...rest }: TextInputProps & { label: string }) {
  const colors = useColors();
  return (
    <View style={{ flex: 1, gap: 4 }}>
      <Words weight={600}>{label}</Words>
      <TextInput
        accessibilityLabel={label}
        maxFontSizeMultiplier={1.6}
        style={[styles.field, { borderColor: colors.field, color: colors.ink }]}
        {...rest}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    height: 46,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 12,
    fontFamily: font(400),
    fontSize: 16,
  },
});
