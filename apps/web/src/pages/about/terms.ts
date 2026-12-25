/** The terms of service, kept whole in each language. */

import { CONTACT_EMAIL, namesOf } from "./legal.ts";
import type { LegalText, Names } from "./legal.ts";
import type { School } from "@uoplan/data/school";

const termsEn = (name: Names): LegalText => ({
  title: "Terms of Service",
  lastUpdated: "Last updated: June 18, 2026",
  intro: `These terms govern your use of uoPlan, a free and independent ${name.plain} course planner. Please read them before using the service.`,
  sections: [
    {
      heading: "Acceptance",
      paragraphs: [
        "By using uoPlan, you agree to these terms. If you do not agree, please do not use the service.",
      ],
    },
    {
      heading: "What uoPlan is",
      paragraphs: [
        `uoPlan is a free planning tool that helps you explore ${name.plain} program requirements and build candidate weekly timetables. It is offered as-is to help you plan.`,
      ],
    },
    {
      heading: "Not affiliated and not official advice",
      paragraphs: [
        `uoPlan is an independent, student-run project and is not affiliated with, endorsed by, or sponsored by ${name.en}.`,
        "The information shown may be inaccurate, incomplete, or out of date, and is not official academic advice. Always confirm requirements, course availability, schedules, and enrolment with the University and its official systems before relying on anything here.",
      ],
    },
    {
      heading: "Acceptable use",
      bullets: [
        "Do not attempt to disrupt, overload, reverse-engineer, or interfere with the service or its infrastructure.",
        "Do not scrape or access the service in an abusive or automated way that harms its operation.",
        "Do not use the service for any unlawful purpose or to harm others.",
      ],
    },
    {
      heading: "Intellectual property",
      paragraphs: [
        "The uoPlan name, design, and code belong to the project (the source code is available under the licence in its public repository).",
        `University course information, program names, and related marks remain the property of their respective owners. uoPlan claims no ownership of ${name.plain} trademarks or content.`,
      ],
    },
    {
      heading: "Donations",
      paragraphs: [
        "Donations are entirely voluntary and help cover hosting and upkeep. They are non-refundable, are not tax-deductible, and do not unlock any additional features, goods, or services.",
      ],
    },
    {
      heading: "No warranty",
      paragraphs: [
        'The service is provided "as is" and "as available", without warranties of any kind, whether express or implied, including fitness for a particular purpose and accuracy of data.',
      ],
    },
    {
      heading: "Limitation of liability",
      paragraphs: [
        "To the fullest extent permitted by law, the project and its contributors are not liable for any damages arising from your use of, or inability to use, the service, including missed deadlines, enrolment problems, or scheduling errors.",
      ],
    },
    {
      heading: "Changes and availability",
      paragraphs: [
        "We may change, suspend, or discontinue any part of the service at any time, and may update these terms. Continued use after an update means you accept the revised terms.",
      ],
    },
    {
      heading: "Governing law",
      paragraphs: [
        "These terms are governed by the laws of the Province of Ontario and the federal laws of Canada applicable therein, without regard to conflict-of-law rules.",
      ],
    },
    {
      heading: "Contact",
      paragraphs: [`Questions about these terms? Email ${CONTACT_EMAIL}.`],
    },
  ],
});

const termsFr = (name: Names): LegalText => ({
  title: "Conditions d’utilisation",
  lastUpdated: "Dernière mise à jour : 18 juin 2026",
  intro: `Ces conditions régissent votre utilisation de uoPlan, un planificateur de cours gratuit et indépendant pour ${name.fr}. Veuillez les lire avant d’utiliser le service.`,
  sections: [
    {
      heading: "Acceptation",
      paragraphs: [
        "En utilisant uoPlan, vous acceptez ces conditions. Si vous ne les acceptez pas, veuillez ne pas utiliser le service.",
      ],
    },
    {
      heading: "Ce qu’est uoPlan",
      paragraphs: [
        `uoPlan est un outil de planification gratuit qui vous aide à explorer les exigences des programmes de ${name.fr} et à créer des horaires hebdomadaires possibles. Il est offert tel quel pour faciliter votre planification.`,
      ],
    },
    {
      heading: "Aucune affiliation et aucun avis officiel",
      paragraphs: [
        `uoPlan est un projet indépendant géré par des étudiants; il n’est ni affilié à ${name.fr}, ni approuvé ou commandité par celle-ci.`,
        "Les renseignements affichés peuvent être inexacts, incomplets ou périmés, et ne constituent pas un avis scolaire officiel. Confirmez toujours les exigences, la disponibilité des cours, les horaires et l’inscription auprès de l’Université et de ses systèmes officiels avant de vous y fier.",
      ],
    },
    {
      heading: "Utilisation acceptable",
      bullets: [
        "Ne tentez pas de perturber, de surcharger, de rétroconcevoir ou de nuire au service ou à son infrastructure.",
        "N’extrayez pas et n’accédez pas au service de manière abusive ou automatisée qui nuit à son fonctionnement.",
        "N’utilisez pas le service à des fins illégales ou pour nuire à autrui.",
      ],
    },
    {
      heading: "Propriété intellectuelle",
      paragraphs: [
        "Le nom, le design et le code de uoPlan appartiennent au projet (le code source est disponible selon la licence figurant dans son dépôt public).",
        `Les renseignements sur les cours, les noms de programmes et les marques connexes de l’Université demeurent la propriété de leurs titulaires respectifs. uoPlan ne revendique aucun droit sur les marques de commerce ou le contenu de ${name.fr}.`,
      ],
    },
    {
      heading: "Dons",
      paragraphs: [
        "Les dons sont entièrement volontaires et aident à couvrir l’hébergement et l’entretien. Ils ne sont pas remboursables, ne sont pas déductibles d’impôt et ne débloquent aucune fonctionnalité, aucun bien ni aucun service supplémentaire.",
      ],
    },
    {
      heading: "Aucune garantie",
      paragraphs: [
        "Le service est fourni « tel quel » et « selon disponibilité », sans garantie d’aucune sorte, expresse ou implicite, y compris quant à son adéquation à un usage particulier et à l’exactitude des données.",
      ],
    },
    {
      heading: "Limitation de responsabilité",
      paragraphs: [
        "Dans toute la mesure permise par la loi, le projet et ses contributeurs ne sont pas responsables des dommages découlant de votre utilisation du service ou de votre incapacité à l’utiliser, y compris les échéances manquées, les problèmes d’inscription ou les erreurs d’horaire.",
      ],
    },
    {
      heading: "Modifications et disponibilité",
      paragraphs: [
        "Nous pouvons modifier, suspendre ou interrompre toute partie du service à tout moment, et mettre à jour ces conditions. Le fait de continuer à utiliser le service après une mise à jour signifie que vous acceptez les conditions révisées.",
      ],
    },
    {
      heading: "Droit applicable",
      paragraphs: [
        "Ces conditions sont régies par les lois de la province de l’Ontario et les lois fédérales du Canada qui y sont applicables, sans égard aux règles de conflit de lois.",
      ],
    },
    {
      heading: "Nous joindre",
      paragraphs: [`Des questions sur ces conditions? Écrivez à ${CONTACT_EMAIL}.`],
    },
  ],
});

export const terms = (school: School): { en: LegalText; fr: LegalText } => ({
  en: termsEn(namesOf(school)),
  fr: termsFr(namesOf(school)),
});
