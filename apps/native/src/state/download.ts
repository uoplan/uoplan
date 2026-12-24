/** Gets data files from the site, and keeps them to work without a connection. */

import { loadSchool, SchoolData, StaleDataError } from "@uoplan/data";
import type { Fetcher } from "@uoplan/data";
import type { IndexFile, SchoolId } from "@uoplan/data/schema";
import { cache, storage } from "./files";

const SITE = process.env.EXPO_PUBLIC_SITE_URL ?? "https://uoplan.party";

async function get(path: string, patience = 30_000): Promise<string> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), patience);
  try {
    const response = await fetch(`${SITE}/${path}`, { signal: stop.signal });
    const isJson = response.headers.get("content-type")?.includes("json");
    if (response.status === 404 || (response.ok && !isJson)) throw new StaleDataError(path);
    if (!response.ok) throw new Error(`${path}: ${response.status}`);
    return await response.text();
  } finally {
    clearTimeout(timer);
  }
}

/** Names carry a hash of the content, so a file that was downloaded stays right. */
export const fetchFile: Fetcher = async (path) => {
  const kept = await cache.read(path);
  if (kept !== null) return JSON.parse(kept);
  const text = await get(`data/${path}`);
  const content: unknown = JSON.parse(text);
  cache.write(path, text);
  return content;
};

const key = (school: SchoolId) => `index:${school}`;

/**
 * Asks the site which index is the newest: `{ "index": "index.7MQoPfT1.json" }`.
 * Without a connection it is the last one used, if any.
 */
export async function newestIndex(school: SchoolId): Promise<string | null> {
  try {
    const { index } = JSON.parse(await get(`latest/${school}.json`, 4000)) as { index: string };
    return index;
  } catch {
    return storage.getItem(key(school));
  }
}

export async function downloadSchool(school: SchoolId): Promise<SchoolData> {
  const index = await newestIndex(school);
  // Never been online with this school: try the index this version was made with.
  if (!index) return loadSchool(school, fetchFile);
  const before = storage.getItem(key(school));
  if (before !== null && before !== index) cache.clear(school);
  const file = (await fetchFile(`${school}/${index}`)) as IndexFile;
  storage.setItem(key(school), index);
  return new SchoolData(file, fetchFile);
}

/** Whether the site has newer data than the app is using. */
export async function hasNewer(school: SchoolId): Promise<boolean> {
  return (await newestIndex(school)) !== storage.getItem(key(school));
}
