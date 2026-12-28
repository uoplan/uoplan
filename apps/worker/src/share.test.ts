import { readFileSync } from "node:fs";
import { encodeShare } from "@uoplan/exchange/share";
import type { Term } from "@uoplan/data/schema";
import { describe, expect, it, vi } from "vitest";
import { drawPreview, wrap } from "./preview/picture.js";
import { termName } from "./preview/text.js";
import { call, createTestEnv } from "./testEnv.js";

const PAGE = `<head><meta property="og:image" content="https://uoplan.party/og-image.png" />
<meta property="og:site_name" content="uoPlan" />
<meta property="og:url" content="https://uoplan.party/schedule">
<meta property="og:title" content="A | uoPlan"><meta property="og:description" content="B"></head>`;

function pageEnv() {
  const { env } = createTestEnv();
  const headers = { ETag: "x", "Content-Security-Policy": "default-src 'self'" };
  env.ASSETS.fetch = vi.fn(async (url) =>
    String(url).includes("/pages/")
      ? Response.json({})
      : new Response(PAGE, { headers: { ...headers, "Content-Type": "text/html" } }),
  );
  return env;
}

const shared = {
  school: "uottawa" as const,
  term: "2271",
  timetable: { "CSI 2110": { LEC: "A00" }, "MAT 1341": { LEC: "B00" } },
};

describe("a shared timetable's page", () => {
  it("has the timetable in its tags", async () => {
    const code = encodeShare(shared);
    const response = await call(pageEnv(), "GET", `/schedule?t=${code}`);
    const page = await response.text();
    expect(page).toContain('og:title" content="Winter 2027 timetable"');
    expect(page).toContain('og:description" content="uOttawa · CSI 2110, MAT 1341"');
    expect(page).toContain(`og:image" content="https://uoplan.party/api/preview/${code}.png"`);
    expect(page).toContain(`og:url" content="https://uoplan.party/schedule?t=${code}"`);
    expect(page).toContain('og:site_name" content="uoPlan"');
    expect(response.headers.get("ETag")).toBeNull();
    expect(response.headers.get("Content-Security-Policy")).toBe("default-src 'self'");
  });

  it("is in French when it was shared in French", async () => {
    const code = encodeShare(shared);
    const page = await (await call(pageEnv(), "GET", `/schedule?t=${code}&l=fr`)).text();
    expect(page).toContain('og:title" content="Horaire, hiver 2027"');
    expect(page).toContain(`${code}.png?l=fr"`);
  });

  it("cannot be broken out of by a title", async () => {
    const code = encodeShare({ ...shared, title: '"><script>$&</script>' });
    const page = await (await call(pageEnv(), "GET", `/schedule?t=${code}`)).text();
    expect(page).toContain('content="&quot;&gt;&lt;script&gt;$&amp;&lt;/script&gt;"');
    expect(page).not.toContain("<script>");
  });

  it.each(["/schedule", "/schedule?t=nope", "/carleton/schedule?t="])(
    "is the usual one for %s",
    async (path) => {
      expect(await (await call(pageEnv(), "GET", path)).text()).toBe(PAGE);
    },
  );
});

describe("a preview's picture", () => {
  const term = {
    id: "2271",
    season: "winter",
    year: 2027,
    weeks: 14,
    breaks: [],
  } as unknown as Term;
  const lecture = { id: "A00", type: "LEC", meetings: [[0, 600, 680, 0x3fff]] };
  const course = { title: "Data", credits: 3, people: {}, sections: [lecture] };
  const draw = (title?: string, language: "en" | "fr" = "en") =>
    drawPreview(
      { ...shared, title },
      { ...term, firstMonday: "2027-01-11", starts: "2027-01-11", ends: "2027-04-14", makeups: [] },
      { "CSI 2110": course } as never,
      language,
    );

  it("shows the classes and what is known of the courses", () => {
    expect(draw()).toContain(">Winter 2027<");
    expect(draw()).toContain(">2 courses · 3 credits<");
    expect(draw().match(/>CSI 2110</g)).toHaveLength(2);
    expect(draw(undefined, "fr")).toContain(">Lun<");
  });

  it("writes a title it has the letters for, safely", () => {
    expect(draw("A <b> & c")).toContain(">A &lt;b&gt; &amp; c<");
    expect(draw("课程表")).toContain(">Winter 2027<");
  });

  it("wraps and cuts long titles", () => {
    expect(wrap("My very long title of a term", 14, 2)).toEqual(["My very long", "title of a…"]);
    expect(wrap("x".repeat(40), 14, 2)).toEqual([`${"x".repeat(14)}…`]);
  });

  it("falls back to the picture of the site", async () => {
    const response = await call(createTestEnv().env, "GET", "/api/preview/nope.png");
    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe("https://uoplan.party/og-image.png");
  });

  it("has the colours of the site", () => {
    const styles = readFileSync(`${import.meta.dirname}/../../web/src/ui/styles.css`, "utf8");
    const [, first] = /--c0: (#\w+)/.exec(styles) ?? [];
    expect(draw()).toContain(first);
  });

  it("names the terms of both schools", () => {
    expect([termName("2269", "en"), termName("202710", "fr")]).toEqual(["Fall 2026", "Hiver 2027"]);
  });
});
