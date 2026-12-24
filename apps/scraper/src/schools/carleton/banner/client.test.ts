import { describe, expect, it } from "vitest";
import { BannerClient } from "./client.ts";
import { readFixture } from "./testUtils.ts";

describe("BannerClient", () => {
  it("opens a session, then posts the whole search form with the subject added", async () => {
    const requests: { url: string; init: RequestInit | undefined }[] = [];
    const client = new BannerClient({
      fetchImpl: async (input, init) => {
        const url = String(input as URL);
        requests.push({ url, init });
        const page = url.includes("p_select_term")
          ? "select-term.html"
          : "search-fields.202630.html";
        return new Response(readFixture(page), {
          headers: [["Set-Cookie", "BIGipServer=abc; Path=/; Secure"]],
        });
      },
    });

    await client.openSession();
    await client.searchCourses("202630", "COMP");

    const [open, form, search] = requests;
    expect(requests).toHaveLength(3);
    expect(new Headers(open.init?.headers).get("Cookie")).toBeNull();
    expect(new Headers(open.init?.headers).get("User-Agent")).toContain("uoplan");
    expect(form.url).toContain("term_code=202630&session_id=26061541");
    expect(new Headers(form.init?.headers).get("Cookie")).toBe("BIGipServer=abc");
    expect(search.url).toBe("https://central.carleton.ca/prod/bwysched.p_course_search");
    expect(search.init?.method).toBe("POST");
    const body = search.init?.body as URLSearchParams;
    // The form's placeholder stays; its empty "All Subjects" option does not.
    expect(body.getAll("sel_subj")).toEqual(["dummy", "COMP"]);
    expect(body.get("sel_number")).toBe("");
    expect(body.get("sel_crn")).toBe("");
  });

  it("tries again after a server error", async () => {
    let calls = 0;
    const client = new BannerClient({
      backoffMs: 0,
      fetchImpl: async () => {
        calls += 1;
        return new Response("ok", { status: calls === 1 ? 503 : 200 });
      },
    });
    await expect(client.openSession()).resolves.toBe("ok");
    expect(calls).toBe(2);
  });
});
