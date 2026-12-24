import type { Need } from "@uoplan/degree";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { defineText, useText } from "../../state/text";
import { Button } from "../../ui/Button";
import { Words } from "../../ui/Words";
import { ToTake } from "./Courses";

const text = defineText({
  en: {
    all: (n: number) => `Show all ${n} courses`,
    browse: "Browse courses",
    subject: (code: string) => `Browse ${code} courses`,
    approval: "The catalogue does not say exactly which courses count. Ask your faculty.",
  },
  fr: {
    all: (n) => `Afficher les ${n} cours`,
    browse: "Parcourir les cours",
    subject: (code) => `Parcourir les cours ${code}`,
    approval: "L’annuaire ne dit pas exactement quels cours comptent. Demandez à votre faculté.",
  },
});

const FEW = 6;

/** The courses that could still fill a requirement, and where to look for others. */
export function CourseNeeds({ needs }: { needs: readonly Need[] }) {
  const t = useText(text);
  const [showsAll, setShowsAll] = useState(false);
  const codes = [...new Set(needs.flatMap((need) => need.courses))];
  // Nobody wants to press a button for the last two.
  const shown = showsAll || codes.length <= FEW + 2 ? codes : codes.slice(0, FEW);
  const filters = needs.flatMap((need) => need.filters);
  const subjects = [...new Set(filters.flatMap((f) => f.subjects?.map((s) => s.subject) ?? []))];
  const links =
    subjects.length > 0 && subjects.length <= 8
      ? subjects.map((code) => [t.subject(code), `/explore?subject=${code}` as const] as const)
      : [[t.browse, "/explore"] as const];
  return (
    <>
      <ToTake choices={shown.map((code) => [code])} />
      {shown.length < codes.length && (
        <Button
          title={t.all(codes.length)}
          style={{ alignSelf: "flex-start" }}
          onPress={() => setShowsAll(true)}
        />
      )}
      {filters.some((f) => f.approval) && (
        <Words size={14} mute>
          {t.approval}
        </Words>
      )}
      {filters.length > 0 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, paddingTop: 6 }}>
          {links.map(([name, address]) => (
            <Button key={name} title={name} onPress={() => router.navigate(address)} />
          ))}
        </View>
      )}
    </>
  );
}
