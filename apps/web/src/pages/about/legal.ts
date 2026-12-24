/** What the privacy policy and the terms are made of. */

import type { School } from "@uoplan/data/school";

export interface LegalSection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
}

export interface LegalText {
  title: string;
  lastUpdated: string;
  intro: string;
  sections: LegalSection[];
}

/** The school's name, alone and as it stands in a sentence. */
export interface Names {
  plain: string;
  en: string;
  fr: string;
}

export const namesOf = ({ name, nameFr }: School): Names => ({
  plain: name,
  en: name.startsWith("University") ? `the ${name}` : name,
  fr: `l’${nameFr}`,
});

export const CONTACT_EMAIL = "admin@uoplan.party";
