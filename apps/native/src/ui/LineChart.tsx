import { scaleSteps, smoothPath } from "@site/ui/curve";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Line, Path } from "react-native-svg";
import { defineText, useText } from "../state/text";
import { useColors } from "../state/theme";
import { Words } from "./Words";

const text = defineText({
  en: { summary: (values: string) => `Line chart. ${values}` },
  fr: { summary: (values) => `Graphique linéaire. ${values}` },
});

export interface Point {
  /** Position in years: 2020.67 is the fall of 2020. */
  at: number;
  /** "Fall 2020" */
  name: string;
  value: number;
}

interface Props {
  /** At least two, oldest first. */
  points: readonly Point[];
  /** The highest value there can be. */
  most: number;
  show: (value: number) => string;
}

const HEIGHT = 200;
const LEFT = 22;
/** Room for half a dot, and for the years below. */
const EDGE = 8;

export function LineChart({ points, most, show }: Props) {
  const t = useText(text);
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const [touched, setTouched] = useState<number>();
  const steps = scaleSteps(
    points.map((p) => p.value),
    most,
  );
  const [low, high] = [steps[0], steps[steps.length - 1]];
  const last = points[points.length - 1];
  const from = points[0].at;
  const inner = Math.max(1, width - LEFT - EDGE);
  const x = (at: number) => LEFT + ((at - from) / (last.at - from)) * inner;
  const y = (value: number) => EDGE + ((high - value) / (high - low)) * (HEIGHT - 2 * EDGE);
  const named = points[touched ?? points.length - 1];
  const years = Array.from(
    { length: Math.floor(last.at) - Math.ceil(from) + 1 },
    (_, i) => Math.ceil(from) + i,
  );
  // About 50 for each year, so that they do not touch.
  const every = Math.max(1, Math.ceil((years.length * 50) / inner));

  const follow = (at: number) => {
    const gaps = points.map((p) => Math.abs(x(p.at) - at));
    setTouched(gaps.indexOf(Math.min(...gaps)));
  };
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={t.summary(points.map((p) => `${p.name}: ${show(p.value)}`).join(", "))}
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onResponderGrant={({ nativeEvent }) => follow(nativeEvent.locationX)}
      onResponderMove={({ nativeEvent }) => follow(nativeEvent.locationX)}
    >
      <Words>
        <Words weight={700}>{show(named.value)}</Words> {named.name}
      </Words>
      <View style={{ height: HEIGHT + 20, pointerEvents: "none" }}>
        {width > 0 && (
          <>
            <Svg width={width} height={HEIGHT}>
              {steps.map((step) => (
                <Line
                  key={step}
                  x1={LEFT}
                  x2={width}
                  y1={y(step)}
                  y2={y(step)}
                  stroke={colors.line}
                />
              ))}
              <Path
                d={smoothPath(points.map((p) => ({ x: x(p.at), y: y(p.value) })))}
                fill="none"
                stroke={colors.series1}
                strokeWidth={2.5}
                strokeLinecap="round"
              />
              <Circle cx={x(named.at)} cy={y(named.value)} r={5} fill={colors.series1} />
            </Svg>
            {steps.map((step) => (
              <Words key={step} size={13} mute style={[styles.step, { top: y(step) - 9 }]}>
                {step}
              </Words>
            ))}
            {years
              .filter((_, i) => i % every === 0)
              .map((year) => (
                <Words
                  key={year}
                  size={13}
                  mute
                  center
                  style={[styles.year, { left: x(year) - 20 }]}
                >
                  {year}
                </Words>
              ))}
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  step: { position: "absolute", left: 0 },
  year: { position: "absolute", bottom: 0, width: 40 },
});
