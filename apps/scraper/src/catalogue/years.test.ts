import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BotChallengeError } from "../shared/errors.ts";
import type { Catalogue } from "./schema.ts";
import { academicYear, PARSER, scrapeYears } from "./years.ts";
import type { YearsPlan } from "./years.ts";

const data = vi.hoisted(() => ({ root: "" }));
vi.mock("../shared/paths.ts", () => ({
  dataPath: (...parts: string[]) => [data.root, ...parts].join("/"),
}));

const catalogue = (code: string): Catalogue => ({
  courses: [{ code, title: "A course", credits: 3, description: "" }],
  programs: [],
});
const folder = () => path.join(data.root, "uottawa", "catalogue");
const read = (name: string): unknown => JSON.parse(readFileSync(path.join(folder(), name), "utf8"));
const plan = (scrape: YearsPlan["scrape"], force = false): YearsPlan => ({
  school: "uottawa",
  firstYear: 2023,
  force,
  scrape,
  end: "",
  logCopy: true,
});

beforeEach(() => {
  data.root = mkdtempSync(path.join(tmpdir(), "years-"));
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.useFakeTimers({ now: new Date(2026, 1, 1), toFake: ["Date"] });
});

describe("academicYear", () => {
  it("begins in September", () => {
    expect(academicYear(new Date(2026, 7, 31))).toBe(2025);
    expect(academicYear(new Date(2026, 8, 1))).toBe(2026);
  });
});

describe("scrapeYears", () => {
  it("writes each year, and copies the current one until September", async () => {
    await scrapeYears(
      plan(async (year) => ({ catalogue: catalogue(`ABC ${year}`), missing: ["b", "a"] })),
    );
    expect(read("catalogue.json")).toEqual({ years: [2026, 2025, 2024, 2023], parser: PARSER });
    expect(read("catalogue.2026.json")).toEqual(catalogue("ABC 2025"));
    expect(read("catalogue.missing.json")).toMatchObject({ 2023: ["a", "b"], 2026: ["a", "b"] });
    expect(JSON.parse(readFileSync(path.join(data.root, "uottawa/indices.json"), "utf8"))).toEqual({
      courses: ["ABC 2023", "ABC 2024", "ABC 2025"],
      programs: [],
      disciplines: ["ABC"],
    });
  });

  it("reads archived years once, and the current one each time", async () => {
    const scrape = vi.fn(async () => ({ catalogue: catalogue("ABC 1000"), missing: [] }));
    await scrapeYears(plan(scrape));
    scrape.mockClear();
    await scrapeYears(plan(scrape));
    expect(scrape.mock.calls).toEqual([[2025]]);
    scrape.mockClear();
    await scrapeYears(plan(scrape, true));
    expect(scrape.mock.calls).toEqual([[2023], [2024], [2025]]);
  });

  it("reads archived years again after a change to the parser", async () => {
    const scrape = vi.fn(async () => ({ catalogue: catalogue("ABC 1000"), missing: [] }));
    await scrapeYears(plan(scrape));
    const old = JSON.stringify({ years: [2025, 2024, 2023], parser: PARSER - 1 });
    writeFileSync(path.join(folder(), "catalogue.json"), old);
    scrape.mockClear();
    const blocked = vi.fn(async () => {
      throw new BotChallengeError("https://example.test");
    });
    await scrapeYears(plan(blocked));
    expect(read("catalogue.json")).toMatchObject({ parser: PARSER - 1 });
    await scrapeYears(plan(scrape));
    expect(scrape.mock.calls).toEqual([[2023], [2024], [2025]]);
    expect(read("catalogue.json")).toMatchObject({ parser: PARSER });
  });

  it("writes no file for a year without courses", async () => {
    await scrapeYears(
      plan(async (year) => ({
        catalogue: year === 2024 ? { courses: [], programs: [] } : catalogue("ABC 1000"),
        missing: [],
      })),
    );
    expect(readdirSync(folder())).not.toContain("catalogue.2024.json");
  });

  it("keeps the last file when the site blocks us", async () => {
    await scrapeYears(plan(async () => ({ catalogue: catalogue("ABC 1000"), missing: [] })));
    writeFileSync(
      path.join(folder(), "catalogue.2025.json"),
      JSON.stringify(catalogue("OLD 1000")),
    );
    const blocked = async () => {
      throw new BotChallengeError("https://example.test");
    };
    await scrapeYears(plan(blocked));
    expect(read("catalogue.2025.json")).toEqual(catalogue("OLD 1000"));
    data.root = mkdtempSync(path.join(tmpdir(), "years-"));
    await expect(scrapeYears(plan(blocked))).rejects.toThrow("Blocked by bot challenge");
  });
});
