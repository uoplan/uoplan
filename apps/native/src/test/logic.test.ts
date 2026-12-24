import { fromTranscript } from "@site/app/transcript";
import { parseTranscript } from "@uoplan/exchange/transcript";
import type { Plan, Swap } from "@uoplan/planner";
import { redirectSystemPath } from "../app/+native-intent";
import { findProfessors } from "../screens/courses/Professors";
import { minutesOf } from "../screens/timetable/clock";
import { spotsFor } from "../screens/timetable/spots";
import { classEvents, dayEvents } from "../state/calendar";
import { fetchFile, hasNewer, newestIndex } from "../state/download";
import { openSite } from "../state/links";
import { loadData, restart, school } from "../state/planner";
import { reminderTimes } from "../state/reminders";
import { schoolDay, schoolTime } from "../state/schoolTime";
import { wipe } from "./device";
import { at, files, winter } from "./site";

jest.mock("../state/links", () => ({ openSite: jest.fn() }));

beforeEach(() => {
  wipe();
  jest.clearAllMocks();
});

test.each([
  ["13:30", 810],
  ["13h30", 810],
  ["1330", 810],
  ["9", 540],
  ["24:00", null],
  ["noon", null],
])("reads the time %s", (typed, minutes) => {
  expect(minutesOf(typed)).toBe(minutes);
});

test("times of day are those of the school, in winter and in summer", () => {
  expect(schoolTime("2027-01-11", 600).toISOString()).toBe("2027-01-11T15:00:00.000Z");
  expect(schoolTime("2027-03-13", 600).toISOString()).toBe("2027-03-13T15:00:00.000Z");
  expect(schoolTime("2027-03-14", 600).toISOString()).toBe("2027-03-14T14:00:00.000Z");
  expect(schoolTime("2027-11-07", 600).toISOString()).toBe("2027-11-07T15:00:00.000Z");
});

test("the day is that of the school", () => {
  expect(schoolDay(new Date("2027-01-11T04:30:00Z"))).toBe("2027-01-10");
  expect(schoolDay(new Date("2027-07-11T04:30:00Z"))).toBe("2027-07-11");
});

test("a class is in the calendar each week but the reading week", () => {
  const section = { id: "A00", type: "LEC", meetings: [at(0, 10)], professors: [0] };
  const course = { code: "CSI 2110", title: "Data", people: { 0: ["Ada"] as [string] } };
  const events = classEvents(winter, [{ ...course, sections: [section] }], "Online");
  const days = events.map((e) => e.startDate.toISOString().slice(0, 10));
  expect(days[0]).toBe("2027-01-11");
  expect(days).toContain("2027-02-08");
  expect(days).not.toContain("2027-02-15");
  expect(events[0]).toMatchObject({ title: "CSI 2110 LEC", notes: "Data\nLEC A00\nAda" });
});

test("a date without an end lasts one day", () => {
  const [event] = dayEvents([{ title: "Exam", detail: "", from: "2027-04-16" }]);
  expect(event.startDate).toEqual(event.endDate);
});

test("reminders come at 9 the day before, soonest first, and not too late", () => {
  const about = (day: string) => ({ title: day, body: "", day });
  const all = ["2027-03-01", "2027-01-22", "2027-01-11"].map(about);
  const left = reminderTimes(all, new Date("2027-01-10T14:30:00Z"));
  expect(left.map((r) => r.at.toISOString())).toEqual([
    "2027-01-21T14:00:00.000Z",
    "2027-02-28T14:00:00.000Z",
  ]);
});

test("a class can go to its other sections, together when at the same time", () => {
  const lecture = (id: string, hour: number) => ({ id, type: "LEC", meetings: [at(0, hour)] });
  const plan = {
    timetable: { "CSI 2110": { LEC: "A" } },
    snapshots: {
      "CSI 2110": {
        sections: [lecture("A", 8), lecture("B", 10), lecture("C", 10), lecture("D", 12)],
      },
    },
  } as unknown as Plan;
  const swaps = ["B", "C"].map((id) => ({ sections: { LEC: id }, moves: {} }) as unknown as Swap);
  const spots = spotsFor({ course: "CSI 2110", type: "LEC" } as never, plan, swaps);
  expect(spots.map(({ start, sections }) => [start, sections])).toEqual([[600, ["B", "C"]]]);
});

test("finds professors by the start of their names, best known first", () => {
  const { professors } = files["data/uottawa/professors.json"] as {
    professors: Parameters<typeof findProfessors>[0];
  };
  const names = (typed: string) => findProfessors(professors, typed).map(([name]) => name);
  expect(names("mart")).toEqual(["Ada Martin", "Zoé Martineau"]);
  expect(names("martin zoe")).toEqual(["Zoé Martineau"]);
  expect(names("artin")).toEqual([]);
});

test("a transcript gives the program, and the courses passed and in progress", async () => {
  const rows = [
    ["2026 Fall Term"],
    ["Honours Computing"],
    ["Course", "Description", "Grade", "Earned", "Average", "Size"],
    ["ITI", "1121", "Computing", "B+", "3.00", "B", "240"],
    ["CSI", "2110", "Data Structures"],
  ];
  const page = rows.flatMap((cells, row) =>
    cells.map((text, column) => ({ text, x: 40 + column * 80, y: 40 + row * 16 })),
  );
  const data = await loadData();
  expect(await fromTranscript(data, parseTranscript([page]))).toMatchObject({
    year: 2026,
    programs: ["honours-computing"],
    passed: [{ code: "ITI 1121", credits: 3 }],
  });
  expect(await fromTranscript(data, parseTranscript([[]]))).toBeNull();
});

describe("downloads", () => {
  test("a file is asked for once", async () => {
    await fetchFile("uottawa/requires.json");
    await fetchFile("uottawa/requires.json");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  test("the last index is used without a connection", async () => {
    restart("uottawa");
    await loadData();
    expect(await hasNewer("uottawa")).toBe(false);
    jest.mocked(fetch).mockRejectedValueOnce(new Error("offline"));
    expect(await newestIndex("uottawa")).toBe("index.test.json");
  });
});

describe("links to the site", () => {
  const open = (path: string) => redirectSystemPath({ path, initial: true });

  test("open what the app has", () => {
    expect(open("https://uoplan.party/schedule?t=1u2271")).toBe("/schedule?t=1u2271");
    expect(open("https://uoplan.party/explore/course/csi-2110")).toBe("/explore/course/csi-2110");
    expect(open("https://uoplan.party/explore/course/csi-2110/feedback")).toBe(
      "/explore/course/csi-2110",
    );
    expect(open("uoplan://schedule?t=1u2271")).toBe("/schedule?t=1u2271");
    expect(openSite).not.toHaveBeenCalled();
  });

  test("open the website for the rest", () => {
    expect(open("https://uoplan.party/news")).toBe("/");
    expect(openSite).toHaveBeenCalledWith("/news");
  });

  test("change the school when they are about another one", () => {
    expect(open("https://uoplan.party/carleton/explore/course/comp-1405")).toBe(
      "/explore/course/comp-1405",
    );
    expect(school.id).toBe("carleton");
    open("https://uoplan.party/explore");
    expect(school.id).toBe("uottawa");
  });
});
