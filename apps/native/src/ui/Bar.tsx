import { StyleSheet, View } from "react-native";
import { useColors } from "../state/theme";

interface Props {
  /** How much is filled, from 0 to 1. */
  share: number;
  /** What comes on top of that later, lighter. */
  later?: number;
  height?: number;
}

/** The words beside it say all that it does, so readers skip it. */
export function Bar({ share, later = 0, height = 8 }: Props) {
  const { accent, faint } = useColors();
  const width = (part: number) => `${Math.min(1, Math.max(0, part)) * 100}%` as const;
  const bar = { height, borderRadius: height / 2, backgroundColor: accent };
  return (
    <View aria-hidden style={[bar, { overflow: "hidden", backgroundColor: faint }]}>
      <View style={[bar, styles.over, { width: width(share + later), opacity: 0.4 }]} />
      <View style={[bar, styles.over, { width: width(share) }]} />
    </View>
  );
}

const styles = StyleSheet.create({ over: { position: "absolute", left: 0 } });
