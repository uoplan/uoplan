import { Link } from "@tanstack/react-router";
import { school } from "../../app/data.ts";
import { Page } from "../../app/Page.tsx";
import { defineText, useText } from "../../app/text.ts";
import css from "./Features.module.css";

const text = defineText({
  en: {
    title: "What uoplan does",
    intro: (name: string) =>
      `A free tool to plan your courses at ${name}. There is no account, and your plans stay on your device.`,
    timetable: "Builds your timetable",
    timetableText:
      "Add the courses you want and see a week where nothing overlaps. Ask for late mornings, a free Friday or better-rated professors, keep hours free for work, or choose each section yourself.",
    save: "Lets you take it with you",
    saveText: "Add your classes to your calendar, or send friends a link.",
    courses: "Helps you choose courses",
    grades:
      "See past grades, what students answered in course surveys, and who teaches each course, with ratings from RateMyProfessors.",
    noGrades:
      "See what each course is about, what it requires, and who teaches it, with ratings from RateMyProfessors.",
    degree: "Keeps track of your degree",
    degreeText: "Choose your program and see which requirements are left and which courses count.",
    transcript: "Your transcript can fill in what you have already passed.",
    not: "What it does not do",
    notText:
      "This site does not enrol you, and it is not official. It is made by students, and its data can be late or wrong. Check important things with the university.",
  },
  fr: {
    title: "Ce que fait uoplan",
    intro: (name) =>
      `Un outil gratuit pour planifier vos cours à ${name}. Il n’y a pas de compte à créer, et vos plans restent sur votre appareil.`,
    timetable: "Il compose votre horaire",
    timetableText:
      "Ajoutez les cours voulus et voyez une semaine où rien ne se chevauche. Demandez des matinées libres, un vendredi de congé ou des professeurs mieux notés, gardez des heures pour le travail, ou choisissez vous-même chaque section.",
    save: "Vous l’emportez avec vous",
    saveText: "Ajoutez vos cours à votre calendrier, ou envoyez un lien à vos amis.",
    courses: "Il vous aide à choisir vos cours",
    grades:
      "Voyez les notes des années passées, les réponses des étudiants aux sondages et les professeurs de chaque cours, avec leurs évaluations sur RateMyProfessors.",
    noGrades:
      "Voyez de quoi parle chaque cours, ce qu’il exige et qui l’enseigne, avec les évaluations de RateMyProfessors.",
    degree: "Il suit votre diplôme",
    degreeText:
      "Choisissez votre programme et voyez quelles exigences il vous reste et quels cours comptent.",
    transcript: "Votre relevé de notes peut indiquer ce que vous avez déjà réussi.",
    not: "Ce qu’il ne fait pas",
    notText:
      "Ce site ne vous inscrit pas aux cours et n’est pas officiel. Il est fait par des étudiants, et ses données peuvent être en retard ou inexactes. Vérifiez ce qui est important auprès de l’université.",
  },
});

export function Features() {
  const t = useText(text);
  return (
    <Page title={t.title}>
      <header className={css.head}>
        <h1>{t.title}</h1>
        <p>{t.intro(school.shortName)}</p>
      </header>
      <div className={css.parts}>
        <Link to="/schedule" className={css.wide}>
          <div>
            <h2>{t.timetable}</h2>
            <p>{t.timetableText}</p>
          </div>
          <Timetable />
        </Link>
        <Link to="/explore">
          <Grades />
          <div>
            <h2>{t.courses}</h2>
            <p>{school.has.grades ? t.grades : t.noGrades}</p>
          </div>
        </Link>
        <Link to="/degree">
          <Credits />
          <div>
            <h2>{t.degree}</h2>
            <p>
              {t.degreeText} {school.has.transcripts && t.transcript}
            </p>
          </div>
        </Link>
      </div>
      <div className={css.more}>
        <section>
          <h2>{t.save}</h2>
          <p>{t.saveText}</p>
        </section>
        <section>
          <h2>{t.not}</h2>
          <p>{t.notText}</p>
        </section>
      </div>
    </Page>
  );
}

/** Colour, day, start and length of each class. */
const CLASSES = [
  [0, 0, 1, 2],
  [2, 0, 4, 2],
  [1, 1, 0, 2],
  [3, 1, 3, 3],
  [0, 2, 1, 2],
  [4, 2, 5, 1.6],
  [1, 3, 0, 2],
  [2, 3, 4, 2],
  [3, 4, 2, 3],
];

const Timetable = () => (
  <svg viewBox="0 0 330 210" aria-hidden="true">
    {[0, 1, 2, 3].map((i) => (
      <path key={i} className={css.line} d={`M0 ${8 + i * 60}h330`} />
    ))}
    {CLASSES.map(([color, day, start, length], i) => (
      <rect
        key={`${day} ${start}`}
        className={css.class}
        style={{ animationDelay: `${i * 0.06}s` }}
        x={day * 66 + 3}
        y={8 + start * 29}
        width="60"
        height={length * 29 - 4}
        rx="10"
        fill={`var(--c${color})`}
      />
    ))}
  </svg>
);

const HEIGHTS = [74, 108, 92, 66, 78, 48, 34, 20, 14];

const Grades = () => (
  <svg viewBox="0 0 330 130" aria-hidden="true">
    {HEIGHTS.map((height, i) => (
      <rect
        key={height}
        className={css.bar}
        style={{ animationDelay: `${i * 0.05}s` }}
        x={i * 37 + 2}
        y={124 - height}
        width="29"
        height={height}
        rx="9"
      />
    ))}
  </svg>
);

/** How much of each requirement is done. */
const DONE = [1, 0.8, 0.45, 0.2];

const Credits = () => (
  <svg viewBox="0 0 330 130" aria-hidden="true">
    {DONE.map((share, i) => (
      <g key={share} transform={`translate(0 ${10 + i * 32})`}>
        <rect className={css.rest} width="330" height="14" rx="7" />
        <rect
          className={css.done}
          style={{ animationDelay: `${i * 0.1}s` }}
          width={330 * share}
          height="14"
          rx="7"
          fill={`var(--c${i}-ink)`}
        />
      </g>
    ))}
  </svg>
);
