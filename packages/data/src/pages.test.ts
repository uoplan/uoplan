import { describe, expect, it } from "vitest";
import { fillPage, pageFile, pageKey } from "./pages.ts";

describe("pageKey", () => {
  it.each([
    ["/", "/"],
    ["/explore/course/CSI2110", "/explore/course/csi2110"],
    ["/explore/", "/explore"],
    ["/explore/program/a%23b", "/explore/program/a#b"],
    ["/%E0%A4%A", "/%e0%a4%a"],
  ])("keeps %s as %s", (path, key) => expect(pageKey(path)).toBe(key));
});

it("spreads pages over files", () => {
  const files = Array.from({ length: 5000 }, (_, i) => pageFile(`/explore/course/csi${i}`));
  expect(new Set(files).size).toBeGreaterThan(900);
});

it("fills in a page as it is", () => {
  const html = `<head><title>x</title><meta name="description" content="x" /></head><div id="root"></div>`;
  const text = { title: "$& T", description: "$1 D", head: "<i>", body: "<h1>B</h1>" };
  expect(fillPage(html, text)).toBe(
    `<head><title>$& T</title><meta name="description" content="$1 D" /><i>\n  </head><div id="root"><main class="static"><h1>B</h1></main></div>`,
  );
});
