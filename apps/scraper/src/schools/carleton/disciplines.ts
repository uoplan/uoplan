import * as cheerio from "cheerio";
import { addSubjects } from "../../catalogue/indices.ts";
import { writeJson } from "../../shared/json.ts";
import { dataPath } from "../../shared/paths.ts";
import { normalizeWhitespace } from "../../shared/text.ts";
import { fetchPage, graduateSubjectsUrl, subjectsUrl } from "./calendar/client.ts";

type DisciplineRow = {
  code: string;
  name: string;
  faculty?: string;
};

type FacultyRow = {
  id: string;
  name: string;
};

type DisciplinesData = {
  sources: string[];
  count: number;
  faculties: FacultyRow[];
  disciplines: DisciplineRow[];
};

const FACULTIES: FacultyRow[] = [
  { id: "arts-social-sciences", name: "Faculty of Arts and Social Sciences" },
  { id: "engineering-and-design", name: "Faculty of Engineering and Design" },
  { id: "public-global-affairs", name: "Faculty of Public and Global Affairs" },
  { id: "science", name: "Faculty of Science" },
  { id: "sprott-school-of-business", name: "Sprott School of Business" },
];

/** The site does not say this anywhere, so new subjects have to be added by hand. */
const FACULTY_BY_CODE: Record<string, string> = {
  ACSE: "engineering-and-design",
  AERO: "engineering-and-design",
  ARCC: "engineering-and-design",
  ARCN: "engineering-and-design",
  ARCS: "engineering-and-design",
  ARCH: "engineering-and-design",
  ARCU: "engineering-and-design",
  BIT: "engineering-and-design",
  CCDP: "arts-social-sciences",
  CIVE: "engineering-and-design",
  ELEC: "engineering-and-design",
  ECOR: "engineering-and-design",
  ENVE: "engineering-and-design",
  IDES: "engineering-and-design",
  IMD: "engineering-and-design",
  IRM: "engineering-and-design",
  ITEC: "engineering-and-design",
  MAAE: "engineering-and-design",
  MECH: "engineering-and-design",
  MECT: "engineering-and-design",
  NET: "engineering-and-design",
  OSS: "engineering-and-design",
  SREE: "engineering-and-design",
  SYSC: "engineering-and-design",

  BIOC: "science",
  BIOL: "science",
  BTEC: "science",
  CHEM: "science",
  COMP: "science",
  DATA: "science",
  ERTH: "science",
  FOOD: "science",
  HLTH: "science",
  INSC: "science",
  ISCI: "science",
  ISAP: "science",
  MATH: "science",
  NEUR: "science",
  NSCI: "science",
  PHYS: "science",
  PSYC: "science",
  STAT: "science",

  BUSI: "sprott-school-of-business",

  AFRI: "arts-social-sciences",
  ALDS: "arts-social-sciences",
  ANTH: "arts-social-sciences",
  ARAB: "arts-social-sciences",
  ARCY: "arts-social-sciences",
  ARTH: "arts-social-sciences",
  ASLA: "arts-social-sciences",
  CGSC: "arts-social-sciences",
  CDNS: "arts-social-sciences",
  CHIN: "arts-social-sciences",
  CLCV: "arts-social-sciences",
  COMS: "arts-social-sciences",
  CRST: "arts-social-sciences",
  DIGH: "arts-social-sciences",
  DIST: "arts-social-sciences",
  EACH: "arts-social-sciences",
  ENGL: "arts-social-sciences",
  ESLA: "arts-social-sciences",
  EURR: "arts-social-sciences",
  FILM: "arts-social-sciences",
  FINS: "arts-social-sciences",
  FREN: "arts-social-sciences",
  FYSM: "arts-social-sciences",
  GEOG: "arts-social-sciences",
  GEOM: "arts-social-sciences",
  GERM: "arts-social-sciences",
  GREK: "arts-social-sciences",
  HIST: "arts-social-sciences",
  HUMS: "arts-social-sciences",
  INDG: "arts-social-sciences",
  ITAL: "arts-social-sciences",
  JAPA: "arts-social-sciences",
  KORE: "arts-social-sciences",
  LANG: "arts-social-sciences",
  LATN: "arts-social-sciences",
  LACS: "arts-social-sciences",
  LING: "arts-social-sciences",
  MEMS: "arts-social-sciences",
  MGDS: "arts-social-sciences",
  MPAD: "arts-social-sciences",
  MUSI: "arts-social-sciences",
  PHIL: "arts-social-sciences",
  PORT: "arts-social-sciences",
  RELI: "arts-social-sciences",
  RUSS: "arts-social-sciences",
  SXST: "arts-social-sciences",
  SOCI: "arts-social-sciences",
  SPAN: "arts-social-sciences",
  TSES: "arts-social-sciences",
  WGST: "arts-social-sciences",

  CHST: "public-global-affairs",
  CIED: "public-global-affairs",
  COOP: "public-global-affairs",
  CRCJ: "public-global-affairs",
  CSEC: "public-global-affairs",
  DBST: "public-global-affairs",
  ECON: "public-global-affairs",
  ENSC: "public-global-affairs",
  ENST: "public-global-affairs",
  GINS: "public-global-affairs",
  HRSJ: "public-global-affairs",
  INAF: "public-global-affairs",
  IPAF: "public-global-affairs",
  JOUR: "public-global-affairs",
  LAWS: "public-global-affairs",
  NURS: "public-global-affairs",
  PADM: "public-global-affairs",
  PAPM: "public-global-affairs",
  POLM: "public-global-affairs",
  PSCI: "public-global-affairs",
  SOWK: "public-global-affairs",

  // Graduate only.
  ARCT: "engineering-and-design",
  BIOM: "engineering-and-design",
  BLDG: "engineering-and-design",
  CIVJ: "engineering-and-design",
  EACJ: "engineering-and-design",
  ECMP: "engineering-and-design",
  EGEN: "engineering-and-design",
  ENVJ: "engineering-and-design",
  EWEX: "engineering-and-design",
  MAAJ: "engineering-and-design",
  SERG: "engineering-and-design",
  TIMG: "engineering-and-design",
  ACCT: "sprott-school-of-business",
  FINA: "sprott-school-of-business",
  IBUS: "sprott-school-of-business",
  ITIS: "sprott-school-of-business",
  MGMT: "sprott-school-of-business",
  MKTG: "sprott-school-of-business",
  STGY: "sprott-school-of-business",
  TOMS: "sprott-school-of-business",
  CLMD: "arts-social-sciences",
  CURA: "arts-social-sciences",
  NRTH: "arts-social-sciences",
  TEAL: "arts-social-sciences",
  EPAF: "public-global-affairs",
  IDMG: "public-global-affairs",
  IPIS: "public-global-affairs",
  PANL: "public-global-affairs",
  PECO: "public-global-affairs",
  PHYJ: "science",
};

function parseDisciplineLine(line: string): DisciplineRow[] {
  const normalized = normalizeWhitespace(line);
  const match = normalized.match(/^(.+?)\s+\(([^)]+)\)$/);
  if (!match) return [];
  const name = normalizeWhitespace(match[1]!);
  const codes = Array.from(new Set(Array.from(match[2]!.matchAll(/[A-Z]{2,5}/g), (m) => m[0])));
  return codes.map((code) => ({
    code,
    name,
    ...(FACULTY_BY_CODE[code] ? { faculty: FACULTY_BY_CODE[code] } : {}),
  }));
}

/** The lists of undergraduate and graduate subjects. The first name of a subject counts. */
export function parseDisciplines(...pages: string[]): DisciplinesData {
  const text = pages
    .map((html) => {
      const $ = cheerio.load(html);
      const list = $("#textcontainer").html() ?? $.root().html() ?? "";
      const lines = list.replaceAll(/<br\s*\/?>|<\/(?:li|p|td|div)>/gi, "\n");
      return cheerio.load(`<div>${lines}</div>`)("div").text();
    })
    .join("\n");
  const byCode = new Map<string, DisciplineRow>();
  for (const line of text.split("\n")) {
    for (const discipline of parseDisciplineLine(line)) {
      if (!byCode.has(discipline.code)) byCode.set(discipline.code, discipline);
    }
  }
  const disciplines = [...byCode.values()].sort((a, b) => a.code.localeCompare(b.code, "en"));
  const usedFacultyIds = new Set(disciplines.map((d) => d.faculty).filter(Boolean));
  const faculties = FACULTIES.filter((faculty) => usedFacultyIds.has(faculty.id));
  return {
    sources: [subjectsUrl(), graduateSubjectsUrl],
    count: disciplines.length,
    faculties,
    disciplines,
  };
}

export async function scrapeDisciplines(): Promise<void> {
  const [undergraduate, graduate] = await Promise.all([
    fetchPage(subjectsUrl()),
    fetchPage(graduateSubjectsUrl),
  ]);
  const data = parseDisciplines(undergraduate, graduate);
  await writeJson(dataPath("carleton", "disciplines.json"), data);
  await addSubjects(
    "carleton",
    data.disciplines.map((d) => d.code),
    "\n",
  );
  console.log(`${data.disciplines.length} disciplines, ${data.faculties.length} faculties`);
}
