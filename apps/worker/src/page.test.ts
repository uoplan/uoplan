import { pageFile } from "@uoplan/data/pages";
import { describe, expect, it, vi } from "vitest";
import { call, createTestEnv } from "./testEnv.js";

const HTML = `<head><title>uoPlan</title><meta name="description" content="x"></head><div id="root"></div>`;
const KEY = "/explore/course/csi2110";
const TEXT = { title: "CSI 2110", description: "Data", head: "<i>", body: "<h1>CSI 2110</h1>" };

function siteEnv(files: Record<string, () => Response> = {}) {
  const { env } = createTestEnv();
  const site: typeof files = { [pageFile(KEY)]: () => Response.json({ [KEY]: TEXT }), ...files };
  const headers = { "Content-Type": "text/html", ETag: "x", "X-Content-Type-Options": "nosniff" };
  env.ASSETS.fetch = vi.fn(
    async (url) => site[new URL(String(url)).pathname]?.() ?? new Response(HTML, { headers }),
  );
  return env;
}

describe("the first page of a visit", () => {
  it.each([KEY, "/explore/course/CSI2110?x=1"])("has its own text at %s", async (path) => {
    const response = await call(siteEnv(), "GET", path);
    const page = await response.text();
    expect(page).toContain("<title>CSI 2110</title>");
    expect(page).toContain('<main class="static"><h1>CSI 2110</h1></main>');
    expect(response.headers.get("ETag")).toBeNull();
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("is the plain page at an address the site does not know", async () => {
    expect(await (await call(siteEnv(), "GET", "/nope")).text()).toBe(HTML);
  });

  it("still opens when the texts cannot be read", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const env = siteEnv({ [pageFile(KEY)]: () => new Response("<html>") });
    expect(await (await call(env, "GET", KEY)).text()).toBe(HTML);
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });

  it("has one address, without a slash at the end", async () => {
    const response = await call(siteEnv(), "GET", `${KEY}/?t=1`);
    expect(response.status).toBe(301);
    expect(response.headers.get("Location")).toBe(`https://uoplan.party${KEY}?t=1`);
  });

  it("passes on files and moved addresses as they are", async () => {
    const env = siteEnv({
      "/new.txt": () => new Response("text", { headers: { "Content-Type": "text/plain" } }),
      "/calendar": () => Response.redirect("https://uoplan.party/schedule", 301),
    });
    expect(await (await call(env, "GET", "/new.txt")).text()).toBe("text");
    expect((await call(env, "GET", "/calendar")).status).toBe(301);
    expect(env.ASSETS.fetch).toHaveBeenCalledWith(expect.anything(), { redirect: "manual" });
  });
});
