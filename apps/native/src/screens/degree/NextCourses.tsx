import { termName } from "@site/app/format";
import { useSuggestions } from "@site/app/suggestions";
import { say } from "../../state/overlay";
import { planner, useTerm } from "../../state/planner";
import { defineText, useLanguage, useText } from "../../state/text";
import { Card } from "../../ui/Card";
import { Row } from "../../ui/Row";
import { Skeleton } from "../../ui/Skeleton";
import { Heading, Words } from "../../ui/Words";

const text = defineText({
  en: {
    title: "Courses to take next",
    why: (term: string) => `You can take these in ${term}, and they count toward your degree.`,
    none: (term: string) => `No other course your degree asks for fits in ${term}.`,
    add: (code: string) => `Add ${code}`,
    added: (code: string, term: string) => `${code} added to ${term}`,
  },
  fr: {
    title: "Cours à suivre ensuite",
    why: (term) =>
      `Vous pouvez suivre ces cours à la session ${term.toLowerCase()}, et ils comptent pour votre diplôme.`,
    none: (term) =>
      `Aucun autre cours exigé par votre diplôme n’entre dans la session ${term.toLowerCase()}.`,
    add: (code) => `Ajouter ${code}`,
    added: (code, term) => `${code} ajouté à la session ${term.toLowerCase()}`,
  },
});

export function NextCourses() {
  const t = useText(text);
  const language = useLanguage();
  const term = useTerm();
  const { list, forDegree } = useSuggestions();
  if (!term) return null;
  const name = termName(language, term);
  const add = async (code: string) => {
    await planner.add(code);
    say(t.added(code, name));
  };
  const isEmpty = list && (!forDegree || list.length === 0);
  return (
    <Card>
      <Heading>{t.title}</Heading>
      <Words mute>{isEmpty ? t.none(name) : t.why(name)}</Words>
      {!isEmpty &&
        (list?.map(({ code, title }) => (
          <Row
            key={code}
            title={code}
            sub={title}
            action="plus"
            accessibilityLabel={`${t.add(code)}, ${title}`}
            onPress={() => void add(code)}
          />
        )) ??
          [0, 1, 2, 3].map((i) => <Skeleton key={i} height={63} />))}
    </Card>
  );
}
