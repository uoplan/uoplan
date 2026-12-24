import { SCHOOLS } from "@uoplan/data/school";
import { fetchHtml } from "../../../shared/http.ts";
import { writeJson } from "../../../shared/json.ts";
import { dataPath } from "../../../shared/paths.ts";
import { parseImportantDatesPages } from "./parse.ts";
import { extractTermPageLinks } from "./parseExtract.ts";
import type { TermPageInput } from "./parseTypes.ts";

const EN_URL = SCHOOLS.uottawa.datesUrl;
const FR_URL = "https://www.uottawa.ca/etudes/dates-importantes-echeances-scolaires";

const SEASONS_FR: Record<string, string> = {
  hiver: "winter",
  automne: "fall",
  "printemps-ete": "spring-summer",
};

/** The same for a term's English and French page: "fall-2026". */
function termOfPage(url: string): string {
  const match = /^(.+)-(\d{4})$/.exec(new URL(url).pathname.split("/").pop() ?? "");
  if (!match) throw new Error(`Unrecognised important-dates term page URL: ${url}`);
  return `${SEASONS_FR[match[1]] ?? match[1]}-${match[2]}`;
}

export async function scrapeDates(): Promise<void> {
  const [enIndex, frIndex] = await Promise.all([fetchHtml(EN_URL), fetchHtml(FR_URL)]);
  // There is a page per term.
  const frUrls = new Map(
    extractTermPageLinks(frIndex, FR_URL).map((url) => [termOfPage(url), url] as const),
  );
  const load = async (sourceId: string, sourceUrl: string): Promise<TermPageInput> => ({
    sourceId,
    sourceUrl,
    html: await fetchHtml(sourceUrl),
  });
  const pages = await Promise.all(
    extractTermPageLinks(enIndex, EN_URL).map(async (enUrl) => {
      const term = termOfPage(enUrl);
      const frUrl = frUrls.get(term);
      if (!frUrl) throw new Error(`No French important-dates page for ${enUrl}`);
      return Promise.all([load(term, enUrl), load(term, frUrl)]);
    }),
  );

  const { en, fr } = parseImportantDatesPages({
    enPages: pages.map(([page]) => page),
    frPages: pages.map(([, page]) => page),
    enSourceUrl: EN_URL,
    frSourceUrl: FR_URL,
  });
  // Both or neither: writing starts only once both are read.
  await writeJson(dataPath("uottawa", "important-dates.en.json"), en);
  await writeJson(dataPath("uottawa", "important-dates.fr.json"), fr);
  console.log(`Important dates of ${en.terms.length} terms`);
}
