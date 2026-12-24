import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchPage, parseProgramIndex, parseSubjectIndex, subjectUrl } from "./client.ts";

afterEach(() => {
  vi.useRealTimers();
});

describe("calendar addresses", () => {
  it("puts past years in a folder", () => {
    expect(subjectUrl("COMP")).toBe("https://calendar.carleton.ca/undergrad/courses/COMP/");
    expect(subjectUrl("COMP", "2014-2015")).toBe(
      "https://calendar.carleton.ca/calendars/2014-2015/undergrad/courses/COMP/",
    );
  });
});

describe("parseSubjectIndex", () => {
  it("reads links and codes in brackets", () => {
    expect(
      parseSubjectIndex(
        `<a href="/undergrad/courses/MATH/">MATH</a> Architecture ( ARCS, ARCC ) (PDF)`,
      ),
    ).toEqual(["ARCC", "ARCS", "MATH"]);
  });
});

describe("parseProgramIndex", () => {
  it("skips the printable PDF", () => {
    expect(
      parseProgramIndex(
        `<a href="/undergrad/undergradprograms/physics/">P</a><a href="/undergrad/undergradprograms/undergradprograms.pdf">PDF</a>`,
      ),
    ).toEqual(["physics"]);
  });
});

describe("fetchPage", () => {
  it("tries three times", async () => {
    vi.useFakeTimers();
    const fetchImpl = vi.fn(async () => new Response("", { status: 503 }));
    const failed = expect(fetchPage("https://example.test/", fetchImpl)).rejects.toThrow(
      "Failed to fetch https://example.test/: HTTP 503",
    );
    await vi.runAllTimersAsync();
    await failed;
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });
});
