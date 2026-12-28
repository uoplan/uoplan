/** The pages that are the same for every school, apart from its name. */

import type { DatesFile } from "@uoplan/data/schema";
import type { School } from "@uoplan/data/school";
import { NEWS } from "../../src/pages/about/news.ts";
import type { LegalText } from "../../src/pages/about/legal.ts";
import { privacy } from "../../src/pages/about/privacy.ts";
import { terms } from "../../src/pages/about/terms.ts";
import { WHATS } from "../../src/pages/compare/what.ts";
import { termName } from "../../src/app/format.ts";
import type { SchoolFiles } from "./data.ts";
import { escape, facts, heading, link, list, ORIGIN, paragraph } from "./html.ts";
import type { Page } from "./html.ts";

const h2 = (text: string): string => `<h2>${escape(text)}</h2>`;

const legal = ({ title, lastUpdated, intro, sections }: LegalText): string =>
  heading(title) +
  paragraph(lastUpdated) +
  paragraph(intro) +
  sections
    .map(
      ({ heading: name, paragraphs = [], bullets = [] }) =>
        h2(name) + paragraphs.map(paragraph).join("") + list(bullets.map(escape)),
    )
    .join("");

const news = (): string =>
  NEWS.map(({ en }) => h2(en.title) + en.body.map(paragraph).join("")).join("");

const dates = (file: DatesFile): string =>
  file.terms
    .map(
      (term) =>
        h2(termName("en", term)) +
        list(term.dates.map(({ topic, text }) => escape(`${topic}: ${text}`))),
    )
    .join("");

const website = (school: School): string =>
  facts({ "@type": "WebSite", name: "uoPlan", url: `${ORIGIN}/` }) +
  facts({
    "@type": "WebApplication",
    name: "uoPlan",
    url: `${ORIGIN}${school.base || "/"}`,
    description: `Free course planner and timetable generator for ${school.name} students.`,
    applicationCategory: "EducationApplication",
    operatingSystem: "Web",
    offers: { "@type": "Offer", price: "0", priceCurrency: "CAD" },
    audience: { "@type": "EducationalAudience", educationalRole: "student" },
  });

interface Draft {
  title: string;
  description: string;
  component?: string;
  body?: string;
  data?: string[];
  unlisted?: boolean;
}

export function mainPages({ school, index, path, read }: SchoolFiles): Page[] {
  const { shortName, name, has } = school;
  const { files, faculties, subjects } = index;
  const timetable = {
    title: `${shortName} timetable builder`,
    description: `Free timetable builder and degree planner for ${name} students. Add your courses and get a week without conflicts, then share it or add it to your calendar.`,
  };
  const pages: Record<string, Draft> = {
    "/": {
      ...timetable,
      title: `uoPlan: ${shortName} course planner`,
      body: list([
        link(`${school.base}/explore`, `${shortName} courses`),
        link(`${school.base}/degree`, "Degree planner"),
        link(`${school.base}/important-dates-and-deadlines`, "Important dates"),
        link(`${school.base}/features`, "What uoPlan does"),
      ]),
    },
    "/schedule": { ...timetable, component: "Timetable" },
    "/explore": {
      title: `${shortName} courses`,
      description: has.grades
        ? `Search ${name} courses and professors. See past grades, course surveys, professor ratings and class times.`
        : `Search ${name} courses and professors. See descriptions, prerequisites, professor ratings and class times.`,
      component: "Courses",
      body:
        list(faculties.map((f) => link(`${school.base}/explore/faculty/${f.slug}`, f.name))) +
        list(
          subjects.map((s) =>
            link(
              `${school.base}/explore/discipline/${s.code.toLowerCase()}`,
              `${s.name} (${s.code})`,
            ),
          ),
        ),
    },
    "/degree": {
      title: `${shortName} degree planner`,
      description: `Choose your ${name} program and the courses you have passed, and see which requirements are left.`,
      component: "Degree",
    },
    "/important-dates-and-deadlines": {
      title: `${shortName} important dates and deadlines`,
      description: `${name} dates for every term: enrolment and withdrawal deadlines, tuition, exams, holidays, and the first and last day of classes.`,
      component: "Dates",
      body: files.dates ? dates(read<DatesFile>(files.dates.en)) : "",
      data: files.dates ? [path(files.dates.en)] : [],
    },
    "/features": {
      title: "What uoPlan does",
      description: `What uoPlan does for ${name} students: timetables without conflicts, courses and professors, and what is left of your degree.`,
      component: "Features",
    },
    "/changelog": {
      title: "What’s new in uoPlan",
      description: `The latest changes to uoPlan, the free course planner for ${name} students.`,
      component: "News",
      body: news(),
    },
    "/donate": {
      title: "Support uoPlan",
      description: `uoPlan is a free course planner without ads for ${name} students. Donations help keep it that way.`,
      component: "Donate",
    },
    "/privacy": {
      title: "Privacy policy",
      description: `What uoPlan does with your data. Your courses and timetable stay on your device.`,
      component: "Legal",
      body: legal(privacy(school).en),
    },
    "/terms": {
      title: "Terms of service",
      description: `The terms of uoPlan, the free course planner for ${name} students.`,
      component: "Legal",
      body: legal(terms(school).en),
    },
  };
  for (const what of WHATS) {
    pages[`/explore/compare/${what}`] = {
      title: `Compare ${shortName} ${what}`,
      description: `Put ${name} ${what} side by side.`,
      component: "Compare",
      unlisted: true,
    };
  }
  if (has.grades && files.trends) {
    pages["/trends"] = {
      title: `${shortName} grade trends`,
      description: `How grades at the ${name} change over the years, for the whole university and for each subject.`,
      component: "Trends",
      data: [path(files.trends)],
    };
  }
  return Object.entries(pages).map(([address, { body = "", ...page }]) => ({
    ...page,
    path: (school.base + address).replace(/(.)\/$/, "$1"),
    body:
      (body.startsWith("<h1>") ? body : heading(page.title) + paragraph(page.description) + body) +
      (address === "/" ? website(school) : ""),
    trail: address === "/" ? undefined : [],
  }));
}
