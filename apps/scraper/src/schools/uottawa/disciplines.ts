import * as cheerio from "cheerio";
import got from "got";
import pLimit from "p-limit";
import { addSubjects } from "../../catalogue/indices.ts";
import { writeJson } from "../../shared/json.ts";
import { dataPath } from "../../shared/paths.ts";
import { normalizeWhitespace } from "../../shared/text.ts";
import { ROOT_URL } from "./catalogue/links.ts";
import { facultyFromHeading, facultyId } from "./faculties.ts";

const LIST_URLS = { en: `${ROOT_URL}/en/courses/`, fr: `${ROOT_URL}/fr/cours/` };
const CODE = /\(([A-Z]{3,4})\)/;

interface Discipline {
  code: string;
  name: string;
  nameFr?: string;
  faculty?: string;
}

/** The names by code, from links such as "Computer Science (CSI)". */
async function readNames(url: string): Promise<Map<string, string>> {
  const $ = cheerio.load(await got(url).text());
  const names = new Map<string, string>();
  $("a").each((_, link) => {
    const label = $(link).text();
    const code = label.match(CODE)?.[1];
    const name = normalizeWhitespace(label.replace(CODE, ""));
    if (code && name) names.set(code, name);
  });
  return names;
}

/** Null when the page does not exist or names no faculty; the subject is kept without it. */
async function readFaculty(code: string, locale: "en" | "fr"): Promise<string | null> {
  try {
    const $ = cheerio.load(await got(`${LIST_URLS[locale]}${code.toLowerCase()}/`).text());
    return facultyFromHeading($("#textcontainer").children("h2").first().text(), locale);
  } catch {
    return null;
  }
}

/** Pages can write a faculty in different ways, so the most common one wins. */
function mostCommon(names: string[]): string | undefined {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "en"))[0]?.[0];
}

export async function scrapeDisciplines(): Promise<void> {
  const [en, fr] = await Promise.all([readNames(LIST_URLS.en), readNames(LIST_URLS.fr)]);
  const disciplines: Discipline[] = [...new Set([...en.keys(), ...fr.keys()])]
    .sort((a, b) => a.localeCompare(b, "en"))
    .map((code) => {
      const nameFr = fr.get(code);
      return { code, name: en.get(code) ?? nameFr ?? code, ...(nameFr ? { nameFr } : {}) };
    });
  if (disciplines.length === 0) throw new Error("The list of courses names no subjects.");

  const faculties = new Map<string, { en: string[]; fr: string[] }>();
  const limit = pLimit(10);
  await Promise.all(
    disciplines.map((discipline) =>
      limit(async () => {
        const [name, nameFr] = await Promise.all([
          readFaculty(discipline.code, "en"),
          readFaculty(discipline.code, "fr"),
        ]);
        const id = name && facultyId(name);
        if (!id) return;
        discipline.faculty = id;
        const names = faculties.get(id) ?? { en: [], fr: [] };
        names.en.push(name);
        if (nameFr) names.fr.push(nameFr);
        faculties.set(id, names);
      }),
    ),
  );

  const data = {
    sources: [LIST_URLS.en, LIST_URLS.fr],
    count: disciplines.length,
    faculties: [...faculties]
      .sort(([a], [b]) => a.localeCompare(b, "en"))
      .map(([id, names]) => {
        const nameFr = mostCommon(names.fr);
        return { id, name: mostCommon(names.en), ...(nameFr ? { nameFr } : {}) };
      }),
    disciplines,
  };
  await writeJson(dataPath("uottawa", "disciplines.json"), data, "");
  await addSubjects(
    "uottawa",
    disciplines.map((d) => d.code),
    "",
  );
  console.log(`${disciplines.length} disciplines, ${faculties.size} faculties`);
}
