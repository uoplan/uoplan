import { StyleSheet, TextInput, View } from "react-native";
import type { TextInputProps } from "react-native";
import { useColors } from "../state/theme";
import { Icon } from "./Icon";
import { font } from "./Words";

/** A field to search in. Its placeholder is also its name. */
export function SearchField({ placeholder, ...rest }: TextInputProps & { placeholder: string }) {
  const colors = useColors();
  return (
    <View>
      <View style={styles.icon}>
        <Icon name="search" color={colors.mute} />
      </View>
      <TextInput
        accessibilityLabel={placeholder}
        placeholder={placeholder}
        placeholderTextColor={colors.mute}
        autoCapitalize="none"
        autoComplete="off"
        autoCorrect={false}
        clearButtonMode="while-editing"
        returnKeyType="search"
        maxFontSizeMultiplier={1.6}
        style={[
          styles.field,
          { borderColor: colors.field, backgroundColor: colors.panel, color: colors.ink },
        ]}
        {...rest}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  icon: {
    pointerEvents: "none",
    position: "absolute",
    zIndex: 1,
    top: 16,
    left: 14,
  },
  field: {
    height: 50,
    paddingLeft: 42,
    paddingRight: 14,
    borderWidth: 1,
    borderRadius: 14,
    fontFamily: font(400),
    fontSize: 16,
  },
});
