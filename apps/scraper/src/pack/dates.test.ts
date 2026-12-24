import { expect, it } from "vitest";
import { daysOff, heldAnyway } from "./dates.ts";
import type { SourceDate, SourceDates } from "./source.ts";

const item = (topic: string, startDate: string, endDate = startDate): SourceDate => ({
  id: topic,
  topic,
  dateText: "",
  effect: /closed|no classes/i.test(topic) ? "no_classes" : "informational",
  interval: { startDate, endDate },
});
const dates = (items: SourceDate[]): SourceDates => ({
  sourceUrl: "",
  terms: [
    {
      termId: "202720",
      season: "spring-summer",
      year: 2027,
      sections: [{ category: "", groups: [{ items }] }],
    },
  ],
});
const breaks = (...items: SourceDate[]) => daysOff("202720", { en: dates(items) }).breaks;

it("names a closure in French, also for a school that only writes English", () => {
  expect(breaks(item("University closed.", "2026-12-24", "2027-01-01"))).toEqual([
    {
      from: "2026-12-24",
      to: "2027-01-01",
      name: "University closed",
      nameFr: "Université fermée",
    },
  ]);
});

it("stops full summer classes between the early and the late ones", () => {
  const last = item(
    "Last day of early summer classes. (NOTE: full summer classes resume July 2.)",
    "2027-06-18",
  );
  const again = item("Late summer classes begin and full summer classes resume.", "2027-07-02");
  expect(breaks(last, again)).toMatchObject([{ from: "2027-06-19", to: "2027-07-01" }]);
  expect(breaks(last)).toEqual([]);
});

it("reads whose classes go on during a break", () => {
  const all = "Reading week. No classes in programs at the faculties of Arts, Law, Medicine.";
  expect(heldAnyway(all)).toEqual([]);
  expect(heldAnyway(all.replace("Law", "Law (except Common Law)"))).toEqual(["CML"]);
  const education = `${all} No reading week for: Faculty of Education, the English program.`;
  expect(heldAnyway(education)).toEqual(["EDU", "PED"]);
  expect(breaks(item(education, "2027-02-14", "2027-02-20"))).toMatchObject([
    { name: "Reading week", except: ["EDU", "PED"] },
  ]);
  expect(breaks(item(all, "2027-02-14"))[0]).not.toHaveProperty("except");
});
