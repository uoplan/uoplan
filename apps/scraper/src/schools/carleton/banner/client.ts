import { sleep } from "../../../shared/sleep.ts";
import { parseSearchForm } from "./parseSearchFields.ts";
import { parseTerms } from "./parseTerms.ts";

const ROOT = "https://central.carleton.ca/prod/";
const USER_AGENT = "uoplan-scraper/1.0 (+https://uoplan.party; Carleton Banner schedule data)";
const RETRIES = 3;

/**
 * A visit to the class search. The site ties a search to the cookies and the session
 * number of the visitor, so each client is one session and makes one request at a time.
 */
export class BannerClient {
  private readonly backoffMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly cookies = new Map<string, string>();
  private sessionId = "";

  constructor(options: { backoffMs?: number; fetchImpl?: typeof fetch } = {}) {
    this.backoffMs = options.backoffMs ?? 1000;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  /** The page that lists the terms, which also opens the session. */
  async openSession(): Promise<string> {
    const html = await this.request("bwysched.p_select_term?wsea_code=EXT");
    this.sessionId = parseTerms(html).sessionId;
    return html;
  }

  /** The search form of a term, which lists its subjects. */
  async fetchSearchForm(term: string): Promise<string> {
    const query = new URLSearchParams({
      wsea_code: "EXT",
      term_code: term,
      session_id: this.sessionId,
    });
    return this.request(`bwysched.p_search_fields?${query.toString()}`);
  }

  async searchCourses(term: string, subject: string): Promise<string> {
    const form = parseSearchForm(await this.fetchSearchForm(term));
    const body = new URLSearchParams(
      form.fields.filter(([name, value]) => !(name === "sel_subj" && value === "")),
    );
    if (!body.has("sel_number")) body.append("sel_number", "");
    if (!body.has("sel_crn")) body.append("sel_crn", "");
    body.append("sel_subj", subject);
    return this.request(form.action || "bwysched.p_course_search", { body, method: "POST" });
  }

  private async request(path: string, init: RequestInit = {}): Promise<string> {
    const url = new URL(path, ROOT);
    const cookie = [...this.cookies].map(([name, value]) => `${name}=${value}`).join("; ");
    const headers = {
      "User-Agent": USER_AGENT,
      ...(init.body ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    };
    for (let attempt = 1; ; attempt++) {
      const response = await this.fetchImpl(url, { ...init, headers });
      for (const header of response.headers.getSetCookie()) {
        const [pair] = header.split(";");
        const at = pair.indexOf("=");
        if (at > 0) this.cookies.set(pair.slice(0, at).trim(), pair.slice(at + 1).trim());
      }
      if (response.ok) return response.text();
      if (response.status < 500 || attempt > RETRIES) {
        throw new Error(`Carleton Banner request failed (${response.status}) for ${url.href}`);
      }
      await sleep(this.backoffMs * attempt);
    }
  }
}
