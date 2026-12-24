import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { defineText, useText } from "../state/text";
import { useColors, useCourseColors } from "../state/theme";
import { Link } from "./Link";
import { Words } from "./Words";

const text = defineText({
  en: {
    failed: "This part did not load.",
    why: "It will come back with your connection, or you can",
    retry: "try again",
    missing: "Nothing is planned at this address.",
    moved: "It may be mistyped, or the page may be gone. Go to",
    home: "your timetable",
  },
  fr: {
    failed: "Cette partie n’a pas pu se charger.",
    why: "Elle reviendra avec votre connexion, ou vous pouvez",
    retry: "réessayer",
    missing: "Rien n’est prévu à cette adresse.",
    moved: "Elle contient peut-être une erreur, ou la page n’existe plus. Aller à",
    home: "votre horaire",
  },
});

/** Classes of a week, as column, top and height, in the colours of courses. */
const CLASSES = [
  [0, 20, 62, 0],
  [0, 262, 70, 3],
  [1, -20, 66, 1],
  [2, 30, 58, 4],
  [2, 280, 80, 5],
  [3, -8, 74, 2],
  [3, 258, 62, 1],
];
const COLUMN = 90;

interface Props {
  /** One sentence. */
  title: string;
  /** What to do about it, before the link that does it. */
  why: string;
  action: string;
  onPress: () => void;
}

/** In place of what should have been here: a week with a class missing, and the words where it was. */
function Lost({ title, why, action, onPress }: Props) {
  const { bg, field, line } = useColors();
  const courseColors = useCourseColors();
  return (
    <View accessibilityRole="alert" style={styles.lost}>
      <Svg
        style={StyleSheet.absoluteFill}
        viewBox="0 0 360 340"
        preserveAspectRatio="xMidYMid slice"
        opacity={0.55}
        aria-hidden
      >
        {[1, 2, 3].map((n) => (
          <Path key={n} d={`M${n * COLUMN} 0V340`} stroke={line} strokeWidth={1.5} />
        ))}
        {CLASSES.map(([column, top, height, color]) => (
          <Rect
            key={`${column} ${top}`}
            x={column * COLUMN + 5}
            y={top}
            width={COLUMN - 10}
            height={height}
            rx={10}
            fill={courseColors(color)[0]}
          />
        ))}
      </Svg>
      <View style={[styles.words, { borderColor: field, backgroundColor: bg }]}>
        <Words size={18}>
          <Words size={18} weight={700}>
            {title}
          </Words>{" "}
          <Words size={18} mute>
            {why}
          </Words>{" "}
          <Link size={18} onPress={onPress}>
            {action}
          </Link>
          .
        </Words>
      </View>
    </View>
  );
}

/** In place of something that could not load. */
export function Failed({ retry }: { retry: () => void }) {
  const t = useText(text);
  return <Lost title={t.failed} why={t.why} action={t.retry} onPress={retry} />;
}

export function NotFound() {
  const t = useText(text);
  const router = useRouter();
  return (
    <Lost title={t.missing} why={t.moved} action={t.home} onPress={() => router.dismissTo("/")} />
  );
}

const styles = StyleSheet.create({
  lost: { justifyContent: "center", minHeight: 340, padding: 14 },
  words: { padding: 22, borderWidth: 2, borderStyle: "dashed", borderRadius: 24 },
});
