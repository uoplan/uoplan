import { ScrollView, StyleSheet, View } from "react-native";
import { Header } from "../../frame/Header";
import { openSheet } from "../../state/overlay";
import { usePlan, usePlanner } from "../../state/planner";
import { defineText, useText } from "../../state/text";
import { useColors } from "../../state/theme";
import { Button } from "../../ui/Button";
import { Board } from "./Board";
import { MyCourses } from "./MyCourses";
import { SaveSheet } from "./SaveSheet";
import { Start } from "./Start";

const text = defineText({ en: { save: "Save" }, fr: { save: "Enregistrer" } });

export function Timetable() {
  const t = useText(text);
  const { bg, panel } = useColors();
  const { courses, blocked } = usePlan();
  const hasProblem = usePlanner((s) => s.problem !== null);
  const isEmpty = courses.length === 0 && blocked.length === 0;
  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <Header panel={!isEmpty}>
        {!isEmpty && (
          <Button
            look="primary"
            title={t.save}
            disabled={hasProblem}
            onPress={() => openSheet(<SaveSheet />)}
          />
        )}
      </Header>
      {isEmpty ? (
        <Start />
      ) : (
        <ScrollView>
          <View style={[styles.page, { backgroundColor: panel }]}>
            <Board />
          </View>
          <View style={styles.page}>
            <MyCourses />
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ page: { paddingHorizontal: 14, paddingBottom: 14 } });
