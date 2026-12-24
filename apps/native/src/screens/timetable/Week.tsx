/**
 * The week with its classes.
 *
 * A long press picks a class up and shows where its other sections are, to drop
 * it on one. A long press on free time, drawn out, blocks it.
 */

import { classType } from "@site/app/classTypes";
import { dayName, time } from "@site/app/format";
import { patternText, shortPattern } from "@site/app/patterns";
import { daysShown, hoursShown } from "@uoplan/planner";
import type { Block, ClassSlot } from "@uoplan/planner";
import { useRef, useState } from "react";
import { Platform, StyleSheet, Vibration, View } from "react-native";
import type { ViewStyle } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { LinearTransition } from "react-native-reanimated";
import { say } from "../../state/overlay";
import { defineText, useLanguage, useText } from "../../state/text";
import { useColors, useCourseColors } from "../../state/theme";
import { Words } from "../../ui/Words";
import { Blocked } from "./Blocked";
import { ClassBlock } from "./ClassBlock";
import type { Spot } from "./spots";

const text = defineText({
  en: {
    away: "Not this week",
    awayShort: "Not on",
    online: "online",
    alone: "No other section fits this timetable",
    sections: (n: number) => `${n} sections`,
  },
  fr: {
    away: "Pas cette semaine",
    awayShort: "Absent",
    online: "en ligne",
    alone: "Aucune autre section n’entre dans cet horaire",
    sections: (n) => `${n} sections`,
  },
});

interface Props {
  slots: ClassSlot[];
  colors: Record<string, number>;
  blocked?: Block[];
  /** Absent: the week can only be looked at. */
  actions?: {
    open: (course: string) => void;
    /** Where else the class could go. */
    spots: (slot: ClassSlot) => Promise<Spot[]>;
    take: (course: string, spot: Spot) => void;
    block: (blocked: Block[]) => void;
  };
  faded?: boolean;
}

interface Drag {
  slot: ClassSlot;
  x: number;
  y: number;
  spots: Spot[];
  over?: Spot;
}

const HOUR = 36;
const GUTTER = 42;
/** Blocked times start and end on the half hour. */
const STEP = 30;
const LONG_PRESS = 280;

/** On iOS there is only a strong one. */
const buzz = () => Platform.OS === "android" && Vibration.vibrate(10);

export function Week({ slots, colors, blocked = [], actions, faded }: Props) {
  const t = useText(text);
  const language = useLanguage();
  const theme = useColors();
  const courseColors = useCourseColors();
  const [width, setWidth] = useState(0);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [painting, setPainting] = useState<Block | null>(null);
  /** The same as `drag`, for the gesture, which outlives a render. */
  const held = useRef<Drag | null>(null);

  const days = daysShown([...slots, ...blocked]);
  const [from, to] = hoursShown([...slots, ...blocked]);
  const height = ((to - from) / 60) * HOUR;
  const hours = Array.from({ length: (to - from) / 120 + 1 }, (_, i) => from + i * 120);
  const column = width / days.length;

  const place = ({ day, start, end }: Block, lane = 0, lanes = 1): ViewStyle => ({
    position: "absolute",
    left: `${((day + lane / lanes) / days.length) * 100}%`,
    width: `${100 / days.length / lanes}%`,
    top: ((start - from) / 60) * HOUR,
    height: ((end - start) / 60) * HOUR,
    padding: 1,
  });
  const dayAt = (x: number) => Math.max(0, Math.min(days.length - 1, Math.floor(x / column)));
  const minuteAt = (y: number) => Math.max(from, Math.min(to, from + (y / HOUR) * 60));

  const update = (next: Drag | null) => {
    held.current = next;
    setDrag(next);
  };

  const showSpots = async (slot: ClassSlot) => {
    if (!actions) return;
    try {
      const spots = await actions.spots(slot);
      if (spots.length === 0) say(t.alone);
      if (held.current?.slot === slot) update({ ...held.current, spots });
    } catch {
      update(null);
    }
  };

  const dragOf = (slot: ClassSlot) => {
    let origin = { x: 0, y: 0 };
    return Gesture.Pan()
      .enabled(actions !== undefined)
      .activateAfterLongPress(LONG_PRESS)
      .runOnJS(true)
      .onStart(({ x, y }) => {
        buzz();
        origin = {
          x: (slot.day + slot.lane / slot.lanes) * column + x,
          y: ((slot.start - from) / 60) * HOUR + y,
        };
        update({ slot, x: 0, y: 0, spots: [] });
        void showSpots(slot);
      })
      .onUpdate(({ translationX, translationY }) => {
        if (!held.current) return;
        const day = dayAt(origin.x + translationX);
        const minute = minuteAt(origin.y + translationY);
        const { spots } = held.current;
        const over = spots.find((s) => s.day === day && minute >= s.start && minute < s.end);
        update({ slot, x: translationX, y: translationY, spots, over });
      })
      .onFinalize((_, finished) => {
        const over = held.current?.over;
        update(null);
        if (finished && over) actions?.take(slot.course, over);
      });
  };

  const paint = Gesture.Pan()
    .enabled(actions !== undefined)
    .activateAfterLongPress(LONG_PRESS)
    .runOnJS(true)
    .onStart(({ x, y }) => {
      buzz();
      const start = Math.min(to - STEP, Math.floor(minuteAt(y) / STEP) * STEP);
      setPainting({ day: dayAt(x), start, end: start + STEP });
    })
    .onUpdate(({ x, y, translationX, translationY }) => {
      const first = Math.min(to - STEP, Math.floor(minuteAt(y - translationY) / STEP) * STEP);
      setPainting({
        day: dayAt(x - translationX),
        start: Math.min(first, Math.floor(minuteAt(y) / STEP) * STEP),
        end: Math.max(first + STEP, Math.ceil(minuteAt(y) / STEP) * STEP),
      });
    })
    .onFinalize((_, finished) => {
      if (finished && painting) actions?.block([...blocked, painting]);
      setPainting(null);
    });

  // A class keeps its element when its section changes, so that it slides over.
  const seen = new Map<string, number>();
  const keyOf = ({ course, type }: ClassSlot) => {
    const n = seen.get(course + type) ?? 0;
    seen.set(course + type, n + 1);
    return `${course} ${type} ${n}`;
  };

  return (
    <View>
      <View style={styles.days} importantForAccessibility="no-hide-descendants" aria-hidden>
        {days.map((day) => (
          <Words key={day} size={14} weight={600} center style={{ flex: 1 }}>
            {dayName(language, day, "short")}
          </Words>
        ))}
      </View>
      <View style={{ height }}>
        <View aria-hidden style={[StyleSheet.absoluteFill, { pointerEvents: "none" }]}>
          {hours.map((hour, i) => (
            <View key={hour} style={{ position: "absolute", width: "100%", top: i * 2 * HOUR }}>
              <View style={[styles.line, { backgroundColor: theme.line }]} />
              <Words
                size={14}
                mute
                line={1.2}
                style={[styles.hour, hour === to && { position: "absolute", bottom: 2 }]}
              >
                {time(hour)}
              </Words>
            </View>
          ))}
        </View>
        <View
          style={styles.grid}
          onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        >
          <GestureDetector gesture={paint}>
            <View testID="free-time" style={StyleSheet.absoluteFill} />
          </GestureDetector>
          {[...blocked, ...(painting ? [painting] : [])].map((block, i) => (
            <View key={i} style={place(block)}>
              <Blocked
                block={block}
                onRemove={
                  actions && block !== painting
                    ? () => actions.block(blocked.filter((b) => b !== block))
                    : undefined
                }
              />
            </View>
          ))}
          {drag?.spots.map((spot) => {
            const [background, ink] = courseColors(colors[drag.slot.course]);
            const over = drag.over?.sections === spot.sections;
            return (
              <View
                key={`${spot.sections[0]} ${spot.day} ${spot.start}`}
                style={[place(spot), { pointerEvents: "none" }]}
              >
                <View
                  style={[
                    styles.spot,
                    {
                      borderStyle: over ? "solid" : "dashed",
                      borderColor: ink,
                      backgroundColor: background,
                      opacity: over ? 1 : 0.75,
                    },
                  ]}
                >
                  <Words size={12} weight={600} color={ink}>
                    {spot.sections.length > 1 ? t.sections(spot.sections.length) : spot.sections[0]}
                  </Words>
                </View>
              </View>
            );
          })}
          {/* oxlint-disable-next-line react/refs -- only the gestures read it, not the render */}
          {slots.map((slot) => {
            const isDragged = slot.key === drag?.slot.key;
            const often = slot.held ? patternText(language, slot.pattern) : t.away;
            const label = [
              slot.course,
              classType(language, slot.type),
              slot.online && t.online,
              often,
              `${dayName(language, slot.day)} ${time(slot.start)}–${time(slot.end)}`,
            ];
            return (
              <Animated.View
                key={keyOf(slot)}
                layout={drag ? undefined : LinearTransition.duration(280)}
                style={[
                  place(slot, slot.lane, slot.lanes),
                  isDragged && {
                    zIndex: 5,
                    transform: [
                      { translateX: drag.x },
                      { translateY: drag.y },
                      { rotate: "1.5deg" },
                    ],
                  },
                  (faded || (drag?.slot.course === slot.course && !isDragged)) && {
                    opacity: faded ? 0.3 : 0.6,
                  },
                ]}
              >
                <GestureDetector gesture={dragOf(slot)}>
                  <ClassBlock
                    course={slot.course}
                    note={slot.held ? shortPattern(language, slot.pattern) : t.awayShort}
                    label={label.filter(Boolean).join(", ")}
                    color={slot.held ? colors[slot.course] : null}
                    lifted={isDragged}
                    onPress={actions && (() => actions.open(slot.course))}
                  />
                </GestureDetector>
              </Animated.View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  days: { flexDirection: "row", marginLeft: GUTTER, paddingBottom: 8 },
  line: { height: 1, marginLeft: GUTTER },
  hour: { marginTop: -1, fontVariant: ["tabular-nums"] },
  grid: { flex: 1, marginLeft: GUTTER },
  spot: { flex: 1, paddingVertical: 3, paddingHorizontal: 4, borderWidth: 2, borderRadius: 8 },
});
