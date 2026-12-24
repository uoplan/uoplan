import { useColors } from "../state/theme";
import { Words } from "./Words";
import type { WordsProps } from "./Words";

/** Words that lead somewhere, also in the middle of a sentence. */
export function Link(props: WordsProps) {
  const { accent } = useColors();
  return <Words accessibilityRole="link" weight={600} color={accent} {...props} />;
}
