/**
 * What changed for students, newest first. Add an entry at the top when they
 * would notice the change; `CHANGELOG.md` lists every version.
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
      title: "A new uoPlan",
      body: [
        "We rebuilt the whole site. It is simpler, it opens faster, and everything works on a phone.",
        "Your timetable, your courses and your degree are now three pages, always one click apart. On a phone, Search is there too, at the bottom of every page.",
      ],
    },
    fr: {
      title: "Un nouveau uoPlan",
      body: [
        "Nous avons refait tout le site. Il est plus simple, s’ouvre plus vite et fonctionne en entier sur un téléphone.",
        "Votre horaire, vos cours et votre diplôme sont maintenant trois pages, toujours à un clic l’une de l’autre. Sur un téléphone, la recherche y est aussi, au bas de chaque page.",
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
      title: "Move things around",
      body: [
        "Drag a class to another time, or block time by drawing on the week. Undo takes back any change.",
        "When your courses can’t fit together, uoPlan says why and what to change.",
      ],
    },
    fr: {
      title: "Déplacez ce que vous voulez",
      body: [
        "Glissez un cours vers une autre heure, ou bloquez du temps en dessinant sur la semaine. Vous pouvez annuler chaque changement.",
        "Quand vos cours ne peuvent pas aller ensemble, uoPlan dit pourquoi et quoi changer.",
      ],
    },
  },
  {
    month: "2026-12-01",
    en: {
      title: "Your degree in one step",
      body: [
        "Upload a transcript or choose your program, and see what you still need.",
        "Fill my term then adds courses that count for your degree and fit together.",
      ],
    },
    fr: {
      title: "Votre diplôme en une étape",
      body: [
        "Importez un relevé de notes ou choisissez votre programme, et voyez ce qu’il vous reste à faire.",
        "« Remplir ma session » ajoute ensuite des cours qui comptent pour votre diplôme et qui vont ensemble.",
      ],
    },
  },
  {
    month: "2026-12-01",
    en: {
      title: "Share a picture of your week",
      body: ["Send a link to your timetable, and the message shows a picture of it."],
    },
    fr: {
      title: "Partagez une image de votre semaine",
      body: ["Envoyez un lien vers votre horaire, et le message en montre une image."],
    },
  },
  {
    month: "2026-12-01",
    en: {
      title: "Grades and ratings, term by term",
      body: [
        "Pick a term on a course or a professor’s page to see the grades of that term, and how students answered the survey.",
      ],
    },
    fr: {
      title: "Notes et évaluations, session par session",
      body: [
        "Choisissez une session sur la page d’un cours ou d’un professeur pour voir les notes de cette session et les réponses des étudiants au sondage.",
      ],
    },
  },
  {
    month: "2026-12-01",
    en: {
      title: "Find online courses",
      body: ["A new filter shows only the courses you can take without coming to campus."],
    },
    fr: {
      title: "Trouvez des cours en ligne",
      body: [
        "Un nouveau filtre ne montre que les cours que vous pouvez suivre sans venir au campus.",
      ],
    },
  },
  {
    month: "2026-09-01",
    en: {
      title: "Bring your timetable from uoZone",
      body: [
        "Save your schedule page in uoZone and open the file in uoPlan to continue from there.",
      ],
    },
    fr: {
      title: "Importez votre horaire de uoZone",
      body: [
        "Enregistrez votre page d’horaire dans uoZone, puis ouvrez le fichier dans uoPlan pour continuer à partir de là.",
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
  {
    month: "2026-07-01",
    en: { title: "uoPlan on the App Store", body: ["uoPlan is now an app for iPhone."] },
    fr: {
      title: "uoPlan dans l’App Store",
      body: ["uoPlan est maintenant aussi une application pour iPhone."],
    },
  },
  {
    month: "2026-07-01",
    en: {
      title: "More about each course",
      body: [
        "Course pages say what a course is about and what you need to take first.",
        "You can also search by topic, even when you don’t know the course’s name.",
      ],
    },
    fr: {
      title: "Plus de détails sur chaque cours",
      body: [
        "La page d’un cours dit de quoi il parle et ce qu’il faut avoir suivi avant.",
        "Vous pouvez aussi chercher par sujet, même sans connaître le nom du cours.",
      ],
    },
  },
  {
    month: "2026-06-01",
    en: {
      title: "Compare side by side",
      body: [
        "Put courses next to each other to see their grades, ratings and requirements at once.",
      ],
    },
    fr: {
      title: "Comparez côte à côte",
      body: [
        "Placez des cours l’un à côté de l’autre pour voir d’un coup leurs notes, leurs évaluations et leurs préalables.",
      ],
    },
  },
  {
    month: "2026-06-01",
    en: {
      title: "What students say",
      body: ["Course and professor pages show how students answered the end-of-term surveys."],
    },
    fr: {
      title: "L’avis des étudiants",
      body: [
        "Les pages des cours et des professeurs montrent les réponses des étudiants aux sondages de fin de session.",
      ],
    },
  },
  {
    month: "2026-06-01",
    en: {
      title: "Who usually teaches it",
      body: ["When a class has no professor yet, uoPlan shows who has often taught it before."],
    },
    fr: {
      title: "Qui le donne d’habitude",
      body: ["Quand un cours n’a pas encore de professeur, uoPlan montre qui l’a souvent donné."],
    },
  },
  {
    month: "2026-05-01",
    en: {
      title: "Past grades",
      body: [
        "See how students did in a course, and with each professor. Your timetable can favour courses with higher grades.",
        "The Grade trends page shows how grades have changed over the years.",
      ],
    },
    fr: {
      title: "Les notes des années passées",
      body: [
        "Voyez les résultats des étudiants dans un cours et avec chaque professeur. Votre horaire peut favoriser les cours où les notes sont plus élevées.",
        "La page Évolution des notes montre comment elles ont changé avec les années.",
      ],
    },
  },
  {
    month: "2026-05-01",
    en: {
      title: "Look up any course or professor",
      body: [
        "Every course, professor, subject and program has its own page, and one search finds them all.",
      ],
    },
    fr: {
      title: "Trouvez un cours ou un professeur",
      body: [
        "Chaque cours, professeur, matière et programme a sa page, et une seule recherche les trouve tous.",
      ],
    },
  },
  {
    month: "2026-05-01",
    en: {
      title: "Keep time free",
      body: ["Block hours for work, sport or sleep, and classes stay out of them."],
    },
    fr: {
      title: "Gardez du temps libre",
      body: [
        "Bloquez des heures pour le travail, le sport ou le sommeil, et aucun cours n’y sera placé.",
      ],
    },
  },
  {
    month: "2026-05-01",
    en: { title: "More programs", body: ["Graduate programs and French immersion are included."] },
    fr: {
      title: "Plus de programmes",
      body: ["Les programmes d’études supérieures et l’immersion en français sont inclus."],
    },
  },
  {
    month: "2026-05-01",
    en: {
      title: "Light or dark",
      body: ["Choose the look you prefer, or let it follow your device."],
    },
    fr: {
      title: "Clair ou sombre",
      body: ["Choisissez l’apparence que vous préférez, ou laissez-la suivre votre appareil."],
    },
  },
  {
    month: "2026-04-01",
    en: {
      title: "Know when a new term is out",
      body: [
        "Turn on notifications and we tell you as soon as the next term’s courses are posted.",
      ],
    },
    fr: {
      title: "Soyez au courant des nouvelles sessions",
      body: [
        "Activez les notifications et nous vous avertissons dès que les cours de la prochaine session sont affichés.",
      ],
    },
  },
  {
    month: "2026-04-01",
    en: {
      title: "Minors and online classes",
      body: ["Add a minor to your program, and choose between classes on campus and online."],
    },
    fr: {
      title: "Mineures et cours en ligne",
      body: [
        "Ajoutez une mineure à votre programme, et choisissez entre les cours sur le campus et en ligne.",
      ],
    },
  },
  {
    month: "2026-03-01",
    en: {
      title: "uoPlan begins",
      body: [
        "Choose your program and courses, and get a week where nothing overlaps.",
        "Upload your transcript to fill in what you have passed, add your classes to your calendar, or send friends a link.",
        "It comes in English and French, with professor ratings from RateMyProfessors.",
      ],
    },
    fr: {
      title: "Les débuts de uoPlan",
      body: [
        "Choisissez votre programme et vos cours, et obtenez une semaine où rien ne se chevauche.",
        "Importez votre relevé de notes pour indiquer ce que vous avez réussi, ajoutez vos cours à votre calendrier, ou envoyez un lien à vos amis.",
        "Le site est en français et en anglais, avec les évaluations des professeurs sur RateMyProfessors.",
      ],
    },
  },
];
