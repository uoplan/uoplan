import { dayName, time } from "@site/app/format";
import type { Block } from "@uoplan/planner";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Defs, Pattern, Rect } from "react-native-svg";
import { defineText, useLanguage, useText } from "../../state/text";
import { useColors } from "../../state/theme";
import { Icon } from "../../ui/Icon";
import { Words } from "../../ui/Words";

const text = defineText({
  en: { blocked: "Blocked", unblock: (when: string) => `Unblock ${when}` },
  fr: { blocked: "Bloqué", unblock: (when) => `Débloquer ${when}` },
});

/** A time kept free. A press frees it again. */
export function Blocked({ block, onRemove }: { block: Block; onRemove?: () => void }) {
  const t = useText(text);
  const language = useLanguage();
  const { mute, faint } = useColors();
  const when = `${dayName(language, block.day)} ${time(block.start)}–${time(block.end)}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t.unblock(when)}
      disabled={!onRemove}
      onPress={onRemove}
      style={[styles.block, { backgroundColor: faint }]}
    >
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <Pattern
            id="hatch"
            patternUnits="userSpaceOnUse"
            width={9}
            height={9}
            patternTransform="rotate(45)"
          >
            <Rect width={2} height={9} fill={mute} fillOpacity={0.25} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#hatch)" />
      </Svg>
      <Words size={11} weight={600} line={1.15} maxFontSizeMultiplier={1.1} numberOfLines={1}>
        {t.blocked}
      </Words>
      {onRemove && (
        <View style={styles.close}>
          <Icon name="close" size={14} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  block: { flex: 1, paddingVertical: 4, paddingHorizontal: 2, overflow: "hidden", borderRadius: 8 },
  close: { position: "absolute", right: 3, bottom: 3 },
});
