/** The privacy policy, kept whole in each language. */

import { CONTACT_EMAIL, namesOf } from "./legal.ts";
import type { LegalText, Names } from "./legal.ts";
import type { School } from "@uoplan/data/school";

const privacyEn = (name: Names): LegalText => ({
  title: "Privacy Policy",
  lastUpdated: "Last updated: December 24, 2026",
  intro: `uoplan is a free, independent course planner for ${name.plain} students. This policy explains what information the service handles and, just as importantly, what it deliberately does not.`,
  sections: [
    {
      heading: "Who we are",
      paragraphs: [
        `uoplan is an independent, student-run project. It is not affiliated with, endorsed by, or sponsored by ${name.en}.`,
        `You can reach us at ${CONTACT_EMAIL}.`,
      ],
    },
    {
      heading: "Information we process",
      paragraphs: ["We keep data collection to the minimum needed to run the planner:"],
      bullets: [
        `University data (public): course, program, schedule, and grade-distribution data sourced from public ${name.plain} pages. This is reference data, not personal information about you.`,
        "Your planning choices: the term, program, passed courses, timetable and preferences you enter are stored on your device. They are not sent to us and are not tied to any account.",
        "Transcript import: if you import a transcript PDF, it is read entirely on your device to find your passed courses. The file and its contents are never uploaded to us.",
        "Shared links: when you choose to share a timetable, the link itself contains the timetable (its term, courses and sections). We do not keep a copy, but anyone who has the link can see the timetable.",
        "Official schedule import: if you import a saved uoZone schedule page, it is parsed entirely on your device to read your enrolled sections and meeting details. The file and its contents are never uploaded to us.",
        "Notifications (optional): if you turn on notifications about new terms, we store only what is needed to deliver them: on the web, your browser’s push subscription; in the app, a device notification token. You can turn these off at any time.",
        "Technical data: like most websites, our hosting provider (Cloudflare) processes standard request information such as IP address and browser type to operate and secure the service. Cloudflare Turnstile is used to prevent abuse of the notification feature.",
        "Visit counts: we use PostHog, hosted in the EU and reached through our own address https://t.uoplan.party, to count visits to pages and a few actions, such as sharing a timetable or turning on notifications. It receives the address of the page without any search or shared timetable in it, and standard technical metadata, but not what you planned, typed or clicked. It stores a random identifier in a first-party cookie and your browser’s local storage so that repeat visits from the same device can be recognized. This identifier is not linked to your name or any account, and is never used for advertising or cross-site tracking.",
      ],
    },
    {
      heading: "What we do not do",
      bullets: [
        "No advertising and no advertising identifiers.",
        "No advertising cookies, no cross-site or cross-device tracking, no session recording or replay, and no automatic recording of clicks.",
        "No selling, renting, or trading of personal information.",
        "No user accounts or behavioural profiles.",
      ],
    },
    {
      heading: "How information is stored",
      paragraphs: [
        "Your planning data lives in your browser or device storage and can be removed at any time by clearing the site’s data or uninstalling the app.",
        "Notification subscriptions are stored by our hosting provider only while you remain subscribed, and are deleted when you unsubscribe.",
      ],
    },
    {
      heading: "Children",
      paragraphs: [
        "uoplan is intended for university students and a general adult audience. It is not directed to children under 13, and we do not knowingly collect personal information from them.",
      ],
    },
    {
      heading: "Your choices",
      bullets: [
        "Clear your local planning data at any time from your browser or device.",
        "Turn off notifications to remove any stored notification subscription.",
        "Turn off visit counts at any time with the switch on this page.",
        `Contact us at ${CONTACT_EMAIL} with any privacy question or request.`,
      ],
    },
    {
      heading: "Changes to this policy",
      paragraphs: [
        "We may update this policy from time to time. Material changes will be reflected on this page with a new date above.",
      ],
    },
    {
      heading: "Contact",
      paragraphs: [`Questions about privacy? Email ${CONTACT_EMAIL}.`],
    },
  ],
});

const privacyFr = (name: Names): LegalText => ({
  title: "Politique de confidentialité",
  lastUpdated: "Dernière mise à jour : 24 décembre 2026",
  intro: `uoplan est un planificateur de cours gratuit et indépendant pour les étudiants de ${name.fr}. Cette politique explique quels renseignements le service traite et, tout aussi important, ce qu’il choisit délibérément de ne pas faire.`,
  sections: [
    {
      heading: "Qui nous sommes",
      paragraphs: [
        `uoplan est un projet indépendant géré par des étudiants. Il n’est ni affilié à ${name.fr}, ni approuvé ou commandité par celle-ci.`,
        `Vous pouvez nous joindre à ${CONTACT_EMAIL}.`,
      ],
    },
    {
      heading: "Renseignements que nous traitons",
      paragraphs: [
        "Nous limitons la collecte de données au strict nécessaire au fonctionnement du planificateur :",
      ],
      bullets: [
        `Données universitaires (publiques) : données sur les cours, les programmes, les horaires et la répartition des notes provenant des pages publiques de ${name.fr}. Ce sont des données de référence, et non des renseignements personnels vous concernant.`,
        "Vos choix de planification : le trimestre, le programme, les cours réussis, l’horaire et les préférences que vous saisissez sont stockés sur votre appareil. Ils ne nous sont pas transmis et ne sont liés à aucun compte.",
        "Importation de relevé : si vous importez un relevé en PDF, il est lu entièrement sur votre appareil afin de trouver vos cours réussis. Le fichier et son contenu ne nous sont jamais transmis.",
        "Liens de partage : lorsque vous choisissez de partager un horaire, le lien contient l’horaire lui-même (son trimestre, ses cours et ses sections). Nous n’en conservons pas de copie, mais toute personne qui a le lien peut voir l’horaire.",
        "Importation de l’horaire officiel : si vous importez une page d’horaire uoZone enregistrée, elle est analysée entièrement sur votre appareil afin de lire vos sections inscrites et les détails des séances. Le fichier et son contenu ne nous sont jamais transmis.",
        "Notifications (facultatives) : si vous activez les notifications sur les nouveaux trimestres, nous ne stockons que ce qui est nécessaire à leur envoi : sur le Web, l’abonnement push de votre navigateur; dans l’application, un jeton de notification de l’appareil. Vous pouvez les désactiver à tout moment.",
        "Données techniques : comme la plupart des sites Web, notre hébergeur (Cloudflare) traite des renseignements de requête standard tels que l’adresse IP et le type de navigateur pour exploiter et sécuriser le service. Cloudflare Turnstile sert à prévenir l’utilisation abusive de la fonction de notification.",
        "Décompte des visites : nous utilisons PostHog, hébergé dans l’UE et joint par notre propre adresse https://t.uoplan.party, pour compter les visites des pages et quelques actions, comme le partage d’un horaire ou l’activation des notifications. PostHog reçoit l’adresse de la page, sans recherche ni horaire partagé, et des métadonnées techniques standard, mais pas ce que vous avez planifié, saisi ou cliqué. Il stocke un identifiant aléatoire dans un témoin de première partie et le stockage local de votre navigateur afin de reconnaître les visites répétées depuis le même appareil. Cet identifiant n’est lié ni à votre nom ni à aucun compte, et n’est jamais utilisé à des fins publicitaires ou de pistage intersite.",
      ],
    },
    {
      heading: "Ce que nous ne faisons pas",
      bullets: [
        "Aucune publicité ni identifiant publicitaire.",
        "Aucun témoin publicitaire, aucun pistage intersite ou interappareils, aucun enregistrement ni rediffusion de session, et aucun enregistrement automatique des clics.",
        "Aucune vente, location ou échange de renseignements personnels.",
        "Aucun compte d’utilisateur ni profil comportemental.",
      ],
    },
    {
      heading: "Conservation des renseignements",
      paragraphs: [
        "Vos données de planification résident dans le stockage de votre navigateur ou de votre appareil et peuvent être supprimées à tout moment en effaçant les données du site ou en désinstallant l’application.",
        "Les abonnements aux notifications sont conservés par notre hébergeur uniquement tant que vous restez abonné, et sont supprimés lorsque vous vous désabonnez.",
      ],
    },
    {
      heading: "Enfants",
      paragraphs: [
        "uoplan s’adresse aux étudiants universitaires et à un public adulte général. Il ne vise pas les enfants de moins de 13 ans, et nous ne recueillons pas sciemment de renseignements personnels les concernant.",
      ],
    },
    {
      heading: "Vos choix",
      bullets: [
        "Effacez vos données de planification locales à tout moment depuis votre navigateur ou votre appareil.",
        "Désactivez les notifications pour supprimer tout abonnement de notification stocké.",
        "Désactivez le décompte des visites à tout moment avec l’interrupteur de cette page.",
        `Écrivez-nous à ${CONTACT_EMAIL} pour toute question ou demande relative à la confidentialité.`,
      ],
    },
    {
      heading: "Modifications de cette politique",
      paragraphs: [
        "Nous pouvons mettre à jour cette politique de temps à autre. Les changements importants seront indiqués sur cette page avec une nouvelle date ci-dessus.",
      ],
    },
    {
      heading: "Nous joindre",
      paragraphs: [`Des questions sur la confidentialité? Écrivez à ${CONTACT_EMAIL}.`],
    },
  ],
});

export const privacy = (school: School): { en: LegalText; fr: LegalText } => ({
  en: privacyEn(namesOf(school)),
  fr: privacyFr(namesOf(school)),
});
