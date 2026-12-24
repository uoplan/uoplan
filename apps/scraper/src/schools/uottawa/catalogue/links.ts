import * as cheerio from "cheerio";
import { fetchHtml } from "../../../shared/http.ts";

export const ROOT_URL = "https://catalogue.uottawa.ca";

export function urlToSlug(url: string): string {
  return url
    .replace(/^https?:\/\/catalogue\.uottawa\.ca(?:\/archive\/\d{4}-\d{4})?\/en\//, "")
    .replace(/\/$/, "");
}

/** The links of a page that fit. They are paths from the root of the site. */
async function readLinks(url: string, fits: RegExp): Promise<string[]> {
  const $ = cheerio.load(await fetchHtml(url));
  const paths = $("a")
    .toArray()
    .map((link) => $(link).attr("href") ?? "")
    .filter((path) => fits.test(path));
  return [...new Set(paths)].map((path) => ROOT_URL + path);
}

/** `folder` is where the year is: "" for the current one, "/archive/2021-2022" for others. */
export function readSubjectLinks(folder: string): Promise<string[]> {
  return readLinks(
    `${ROOT_URL}${folder}/en/courses/`,
    new RegExp(`^${folder}/en/courses/[a-z]{3,4}/$`),
  );
}

export function readProgramLinks(folder: string): Promise<string[]> {
  return readLinks(
    `${ROOT_URL}${folder}/en/programs/`,
    new RegExp(`^${folder}/en/(?:undergrad|graduate)/`),
  );
}
