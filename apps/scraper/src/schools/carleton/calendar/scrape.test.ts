import { describe, expect, it, vi } from "vitest";
import { scrapeCalendar } from "./scrape.ts";

const SITE = "https://calendar.carleton.ca/undergrad";
const PAGES: Record<string, string> = {
  "/courses/": `<a href="/undergrad/courses/COMP/">COMP</a><a href="/undergrad/courses/FAIL/">FAIL</a>`,
  "/courses/COMP/": `<div class="courseblock"><strong><span class="courseblocktitle"><span class="courseblockcode">COMP&#160;1005</span> [0.5 credit]<br/>Intro</span></strong><br/>Description.<br/><div class="coursedescadditional">Lectures three hours a week.<br/></div><br/></div>`,
  "/undergradprograms/": `<a href="/undergrad/undergradprograms/computerscience/">Computer Science</a>`,
  "/undergradprograms/computerscience/": `<h3 id="Program_A">Program A (1.0 credits)</h3><table class="sc_courselist"><tr><td><span class="courselistcomment"><strong>1. 0.5 credit in free electives</strong></span></td><td class="hourscol">0.5</td></tr><tr class="listsum"><td>Total Credits</td><td>0.5</td></tr></table>`,
};

describe("scrapeCalendar", () => {
  it("goes on after a page that fails, and lists it", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetch = async (url: string) => {
      if (url.endsWith("/grad/courses/")) return `(<a href="COMP/">COMP</a>)`;
      if (url.endsWith("/grad/courses/COMP/")) {
        return PAGES["/courses/COMP/"]
          .replace("1005", "5001")
          .replace("Intro", "(CSI 5113)<br/>Languages");
      }
      const page = PAGES[url.slice(SITE.length)];
      if (!page) throw new Error("boom");
      return page;
    };
    const { catalogue, missing } = await scrapeCalendar({ fetch });
    expect(catalogue.courses.map((c) => [c.code, c.title])).toEqual([
      ["COMP 1005", "Intro"],
      ["COMP 5001", "Languages"],
    ]);
    expect(catalogue.programs.map((p) => p.slug)).toEqual(["computerscience#Program_A"]);
    expect(missing).toEqual([`${SITE}/courses/FAIL/`]);
  });
});
