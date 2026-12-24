import type { SurveyTopic } from "@uoplan/data/schema";
import { defineText } from "./text.ts";
import type { Text } from "./text.ts";

/** What each survey question asked about, in a few words. */
export const surveyTopics: Text<Record<SurveyTopic, string>> = defineText({
  en: {
    teaching: "Good teaching",
    clear: "Explains clearly",
    prepared: "Well prepared",
    stimulating: "Interesting classes",
    feedback: "Useful feedback",
    available: "Available for questions",
    respect: "Respects students",
    organized: "Well organized",
    expectations: "Clear expectations",
    tests: "Tests match the course",
    learned: "Learned a lot",
    methods: "Good teaching methods",
    useful: "Useful knowledge",
    overall: "Overall",
    recommend: "Would recommend",
    workload: "Workload",
  },
  fr: {
    teaching: "Bon enseignement",
    clear: "Explications claires",
    prepared: "Bonne préparation",
    stimulating: "Cours intéressants",
    feedback: "Rétroaction utile",
    available: "Disponibilité pour les questions",
    respect: "Respect des étudiants",
    organized: "Bonne organisation",
    expectations: "Attentes claires",
    tests: "Examens fidèles au cours",
    learned: "Beaucoup d’apprentissages",
    methods: "Bonnes méthodes d’enseignement",
    useful: "Connaissances utiles",
    overall: "Dans l’ensemble",
    recommend: "Cours recommandé",
    workload: "Charge de travail",
  },
});
