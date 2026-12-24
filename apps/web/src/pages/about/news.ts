/**
 * What changed for students, newest first. Add an entry at the top when they
 * would notice the change; `CHANGELOG.md` lists every change to the code.
 */

import { SCHOOLS } from "@uoplan/data/school";

interface Words {
  title: string;
  body: string[];
}

export interface NewsEntry {
  /** First day of the month. */
  month: string;
  en: Words;
  fr: Words;
}

export const NEWS: NewsEntry[] = [
  {
    month: "2026-12-01",
    en: {
      title: "A new uoplan",
      body: [
        "We rebuilt the whole site. It is simpler, it opens faster, and everything works on a phone.",
        "Your timetable, your courses and your degree are now three pages, always one click apart.",
      ],
    },
    fr: {
      title: "Un nouveau uoplan",
      body: [
        "Nous avons refait tout le site. Il est plus simple, s’ouvre plus vite et fonctionne en entier sur un téléphone.",
        "Votre horaire, vos cours et votre diplôme sont maintenant trois pages, toujours à un clic l’une de l’autre.",
      ],
    },
  },
  {
    month: "2026-12-01",
    en: {
      title: "Timetables build themselves",
      body: [
        "Add a course and your timetable appears straight away. There is no Generate button any more.",
        "Pick a different section by selecting any class.",
      ],
    },
    fr: {
      title: "Les horaires se font tout seuls",
      body: [
        "Ajoutez un cours et votre horaire apparaît aussitôt. Il n’y a plus de bouton Générer.",
        "Pour changer de section, sélectionnez n’importe quel cours dans l’horaire.",
      ],
    },
  },
  {
    month: "2026-12-01",
    en: {
      title: "Your degree in one step",
      body: ["Upload a transcript or choose your program, and see what you still need."],
    },
    fr: {
      title: "Votre diplôme en une étape",
      body: [
        "Importez un relevé de notes ou choisissez votre programme, et voyez ce qu’il vous reste à faire.",
      ],
    },
  },
  {
    month: "2026-09-01",
    en: {
      title: "Bring your timetable from uoZone",
      body: [
        "Save your schedule page in uoZone and open the file in uoplan to continue from there.",
      ],
    },
    fr: {
      title: "Importez votre horaire de uoZone",
      body: [
        "Enregistrez votre page d’horaire dans uoZone, puis ouvrez le fichier dans uoplan pour continuer à partir de là.",
      ],
    },
  },
  {
    month: "2026-08-01",
    en: {
      title: `${SCHOOLS.carleton.name} joins`,
      body: [
        "Its courses, programs, professors and dates are here too. Switch schools in the menu.",
      ],
    },
    fr: {
      title: `L’${SCHOOLS.carleton.nameFr} s’ajoute`,
      body: [
        "Ses cours, ses programmes, ses professeurs et ses dates sont là aussi. Changez d’université dans le menu.",
      ],
    },
  },
  {
    month: "2026-07-01",
    en: {
      title: "Important dates",
      body: [
        "Deadlines, holidays and exam periods are on one page, ready to add to your calendar.",
      ],
    },
    fr: {
      title: "Dates importantes",
      body: [
        "Les dates limites, les congés et les périodes d’examens sont sur une seule page, prêts à ajouter à votre calendrier.",
      ],
    },
  },
];
