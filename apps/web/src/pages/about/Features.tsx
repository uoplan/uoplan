import { school } from "../../app/data.ts";
import { Page } from "../../app/Page.tsx";
import { defineText, useText } from "../../app/text.ts";
import { LinkButton } from "../../ui/Button.tsx";
import css from "./Reading.module.css";

const text = defineText({
  en: {
    title: "What uoplan does",
    intro: (name: string) =>
      `A free tool to plan your courses at ${name}. There is no account, and your plans stay on your device.`,
    timetable: "Builds your timetable",
    timetableText:
      "Add the courses you want and see a week where nothing overlaps. Ask for late mornings, a free Friday or better-rated professors, keep hours free for work, or choose each section yourself.",
    timetableLink: "Make a timetable",
    save: "Lets you take it with you",
    saveText: "Add your classes to your calendar, or send friends a link.",
    courses: "Helps you choose courses",
    grades:
      "See past grades, what students answered in course surveys, and who teaches each course, with ratings from RateMyProfessors.",
    noGrades:
      "See what each course is about, what it requires, and who teaches it, with ratings from RateMyProfessors.",
    coursesLink: "Browse courses",
    degree: "Keeps track of your degree",
    degreeText: "Choose your program and see which requirements are left and which courses count.",
    transcript: "Your transcript can fill in what you have already passed.",
    degreeLink: "See your degree",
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
    timetableLink: "Faire un horaire",
    save: "Vous l’emportez avec vous",
    saveText: "Ajoutez vos cours à votre calendrier, ou envoyez un lien à vos amis.",
    courses: "Il vous aide à choisir vos cours",
    grades:
      "Voyez les notes des années passées, les réponses des étudiants aux sondages et les professeurs de chaque cours, avec leurs évaluations sur RateMyProfessors.",
    noGrades:
      "Voyez de quoi parle chaque cours, ce qu’il exige et qui l’enseigne, avec les évaluations de RateMyProfessors.",
    coursesLink: "Parcourir les cours",
    degree: "Il suit votre diplôme",
    degreeText:
      "Choisissez votre programme et voyez quelles exigences il vous reste et quels cours comptent.",
    transcript: "Votre relevé de notes peut indiquer ce que vous avez déjà réussi.",
    degreeLink: "Voir votre diplôme",
    not: "Ce qu’il ne fait pas",
    notText:
      "Ce site ne vous inscrit pas aux cours et n’est pas officiel. Il est fait par des étudiants, et ses données peuvent être en retard ou inexactes. Vérifiez ce qui est important auprès de l’université.",
  },
});

export function Features() {
  const t = useText(text);
  return (
    <Page title={t.title} narrow>
      <div className={css.reading}>
        <h1>{t.title}</h1>
        <p>{t.intro(school.shortName)}</p>
        <section>
          <h2>{t.timetable}</h2>
          <p>{t.timetableText}</p>
          <LinkButton to="/schedule">{t.timetableLink}</LinkButton>
        </section>
        <section>
          <h2>{t.courses}</h2>
          <p>{school.has.grades ? t.grades : t.noGrades}</p>
          <LinkButton to="/explore">{t.coursesLink}</LinkButton>
        </section>
        <section>
          <h2>{t.degree}</h2>
          <p>
            {t.degreeText} {school.has.transcripts && t.transcript}
          </p>
          <LinkButton to="/degree">{t.degreeLink}</LinkButton>
        </section>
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
