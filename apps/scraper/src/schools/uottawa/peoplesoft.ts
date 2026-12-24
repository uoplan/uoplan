import { got } from "got";
import type { Got } from "got";
import { CookieJar } from "tough-cookie";

/** The public class search. It needs cookies, and gives each visitor a session. */
export const CLASS_SEARCH_URL =
  "https://uocampus.public.uottawa.ca/psc/csprpr9pub/EMPLOYEE/SA/c/UO_SR_AA_MODS.UO_PUB_CLSSRCH.GBL";

/** The first visits can end on other pages, so it loads until `read` finds what it needs. */
export async function openClassSearch<T>(
  what: string,
  read: (html: string, client: Got) => T | null,
): Promise<T> {
  const client = got.extend({ cookieJar: new CookieJar() });
  let html = "";
  for (let attempt = 1; attempt <= 10; attempt++) {
    html = (await client.get(CLASS_SEARCH_URL)).body;
    const found = read(html, client);
    if (found) return found;
  }
  const start = html.slice(0, 400).replaceAll(/\s+/g, " ");
  throw new Error(`Class search: no sign of ${what} after 10 attempts. The page begins: ${start}`);
}
