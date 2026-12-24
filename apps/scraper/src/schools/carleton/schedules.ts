import { writeJson } from "../../shared/json.ts";
import { getErrorMessage } from "../../shared/errors.ts";
import type { Options } from "../../shared/options.ts";
import { dataPath } from "../../shared/paths.ts";
import type { Term } from "../../shared/types.ts";
import type { SchedulesData } from "../../schedules/types.ts";
import { BannerClient } from "./banner/client.ts";
import type { CarletonSection } from "./banner/parseCourseSearch.ts";
import { parseCourseSearch } from "./banner/parseCourseSearch.ts";
import { parseSubjectOptions } from "./banner/parseSearchFields.ts";
import { parseTerms } from "./banner/parseTerms.ts";
import { toSchedulesData } from "./banner/toSchedulesData.ts";

type Search = Pick<BannerClient, "searchCourses">;

/** Sessions at the same time. One alone needs over 10 minutes for the usual three terms. */
const SESSIONS = 12;

export async function fetchTerms(): Promise<Term[]> {
  return parseTerms(await new BannerClient().openSession()).terms;
}

/** Under load the site now and then finds nothing, so nothing is only believed twice. */
async function searchSubject(client: Search, term: string, subject: string) {
  const search = async () => parseCourseSearch(await client.searchCourses(term, subject));
  const sections = await search();
  return sections.length > 0 ? sections : search();
}

/** Reads the subjects of a term, each client taking the next one that is left. */
export async function readTerm(
  clients: Search[],
  term: string,
  subjects: string[],
): Promise<SchedulesData> {
  // By place in the list, so that the file does not depend on who finishes first.
  const found: CarletonSection[][] = subjects.map(() => []);
  const left = subjects.entries();
  await Promise.all(
    clients.map(async (client) => {
      for (const [i, subject] of left) {
        try {
          found[i] = await searchSubject(client, term, subject);
        } catch (error) {
          console.error(`${subject} (${term}): ${getErrorMessage(error)}`);
        }
      }
    }),
  );
  return toSchedulesData(term, found.flat());
}

export async function scrapeSchedules(options: Options): Promise<void> {
  const first = new BannerClient();
  const { terms } = parseTerms(await first.openSession());
  const chosen = terms.filter((term) => options.terms?.includes(term.termId) ?? true);
  if (chosen.length === 0) throw new Error(`Carleton does not list ${options.terms?.join(", ")}`);

  const others = Array.from({ length: (options.concurrency ?? SESSIONS) - 1 }, async () => {
    const client = new BannerClient();
    await client.openSession();
    return client;
  });
  const clients = [first, ...(await Promise.all(others))];

  for (const { termId, name } of chosen) {
    const subjects = options.subject
      ? [options.subject]
      : parseSubjectOptions(await first.fetchSearchForm(termId));
    if (subjects.length === 0) throw new Error(`Carleton Banner lists no subjects for ${termId}`);
    console.log(`${name} (${termId}): reading ${subjects.length} subjects...`);
    const data = await readTerm(clients, termId, subjects);
    await writeJson(dataPath("carleton", "schedules", `schedules.${termId}.json`), data);
    console.log(`${name} (${termId}): ${data.totalWithSchedules} courses`);
  }
}
