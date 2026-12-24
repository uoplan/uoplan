import type { Language } from "./text.ts";

/** Names of the types of class, by the schools' abbreviations. */
const NAMES: Record<string, [en: string, fr: string]> = {
  LEC: ["Lecture", "Cours"],
  LAB: ["Lab", "Labo"],
  TUT: ["Tutorial", "Tutoriel"],
  DGD: ["Discussion", "Discussion"],
  SEM: ["Seminar", "Séminaire"],
  REC: ["Research", "Recherche"],
  STG: ["Work term", "Stage"],
  TLB: ["Tutorial and lab", "Tutoriel et labo"],
  PRA: ["Practicum", "Travaux pratiques"],
  TST: ["Test", "Test"],
  WKS: ["Workshop", "Atelier"],
  PRB: ["Problem session", "Résolution de problèmes"],
  STU: ["Studio", "Studio"],
  CAP: ["Capstone", "Projet de synthèse"],
  CMP: ["Comprehensive", "Examen de synthèse"],
  IND: ["Independent study", "Étude individuelle"],
  DIR: ["Directed study", "Étude dirigée"],
  RES: ["Research essay", "Mémoire de recherche"],
  RPR: ["Research project", "Projet de recherche"],
  HES: ["Honours essay", "Mémoire de spécialisation"],
  MTH: ["Master’s thesis", "Thèse de maîtrise"],
  PTH: ["PhD thesis", "Thèse de doctorat"],
  FPL: ["Field placement", "Stage sur le terrain"],
  FLD: ["Field course", "Cours sur le terrain"],
  FLM: ["Film screening", "Projection"],
  OTH: ["Class", "Classe"],
  NTC: ["Class", "Classe"],
};

export const classType = (language: Language, type: string): string =>
  NAMES[type]?.[language === "fr" ? 1 : 0] ?? type;
