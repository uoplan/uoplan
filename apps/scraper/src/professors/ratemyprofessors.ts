import got from "got";
import type { SchoolId } from "@uoplan/data/school";
import { SCRAPERS } from "../schools/index.ts";
import { writeJson } from "../shared/json.ts";
import { dataPath } from "../shared/paths.ts";
import { sleep } from "../shared/sleep.ts";
import { normalizeWhitespace } from "../shared/text.ts";

const GRAPHQL_URL = "https://www.ratemyprofessors.com/graphql";
const PAGE_SIZE = 1000;
const WAIT = 300;

const QUERY = `query TeacherSearchPaginationQuery(
  $count: Int!
  $cursor: String
  $query: TeacherSearchQuery!
) {
  search: newSearch {
    ...TeacherSearchPagination_search_1jWD3d
  }
}
fragment TeacherCard_teacher on Teacher {
  id
  legacyId
  avgRating
  numRatings
  firstName
  lastName
}
fragment TeacherSearchPagination_search_1jWD3d on newSearch {
  teachers(query: $query, first: $count, after: $cursor) {
    didFallback
    edges {
      node {
        ...TeacherCard_teacher
      }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
    resultCount
    filters {
      field
      options {
        value
        id
      }
    }
  }
}`;

interface Teachers {
  edges: {
    node: {
      id: string;
      legacyId: number;
      avgRating: number | null;
      numRatings: number;
      firstName: string;
      lastName: string;
    };
  }[];
  pageInfo: { hasNextPage: boolean; endCursor: string | null };
}

interface Professor {
  id: string;
  legacyId: number;
  name: string;
  rating: number | null;
  numRatings: number;
}

async function fetchPage(schoolID: string, cursor: string | null): Promise<Teachers> {
  const { errors, data } = await got
    .post(GRAPHQL_URL, {
      json: {
        query: QUERY,
        operationName: "TeacherSearchPaginationQuery",
        variables: { count: PAGE_SIZE, cursor, query: { text: "", schoolID, fallback: true } },
      },
      headers: { "User-Agent": "Mozilla/5.0 (compatible; uoplan-scraper/1.0)" },
    })
    .json<{ data?: { search?: { teachers?: Teachers } }; errors?: unknown[] }>();
  if (errors?.length) throw new Error(`GraphQL errors: ${JSON.stringify(errors)}`);
  if (!data?.search?.teachers) throw new Error("RateMyProfessors sent no list of teachers.");
  return data.search.teachers;
}

/** Joins professors with the same name, and averages their ratings. The first one stays. */
export function joinSameNames(professors: Professor[]): Professor[] {
  const byName = new Map<string, Professor>();
  for (const professor of professors) {
    const key = professor.name.toLowerCase();
    const known = byName.get(key);
    if (!known) {
      byName.set(key, { ...professor });
      continue;
    }
    const total = known.numRatings + professor.numRatings;
    if (known.rating === null) known.rating = professor.rating;
    else if (professor.rating !== null && total > 0) {
      known.rating =
        (known.rating * known.numRatings + professor.rating * professor.numRatings) / total;
    }
    known.numRatings = total;
  }
  return [...byName.values()].sort(
    (a, b) => a.name.localeCompare(b.name) || a.legacyId - b.legacyId,
  );
}

export async function scrapeRateMyProfessors(school: SchoolId): Promise<void> {
  // How their API writes the number of a school.
  const id = Buffer.from(`School-${SCRAPERS[school].rateMyProfessorsId}`).toString("base64");
  const all: Professor[] = [];
  let cursor: string | null = null;
  do {
    if (cursor) await sleep(WAIT);
    const { edges, pageInfo } = await fetchPage(id, cursor);
    for (const { node } of edges) {
      all.push({
        id: node.id,
        legacyId: node.legacyId,
        name: normalizeWhitespace(`${node.firstName} ${node.lastName}`),
        rating: node.avgRating,
        numRatings: node.numRatings,
      });
    }
    console.log(`${all.length} professors...`);
    cursor = pageInfo.hasNextPage ? pageInfo.endCursor : null;
  } while (cursor);

  const professors = joinSameNames(all);
  const data = { resultCount: professors.length, professors };
  await writeJson(dataPath(school, "ratemyprofessors.json"), data, "");
  console.log(`${professors.length} professors with different names`);
}
