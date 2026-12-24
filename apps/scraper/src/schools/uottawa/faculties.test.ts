import { describe, expect, it } from "vitest";
import { facultyFromHeading, facultyId } from "./faculties.ts";

describe("facultyFromHeading", () => {
  it("reads English and French headings", () => {
    const en = (faculty: string) =>
      facultyFromHeading(`Courses in biology (BIO) are offered by ${faculty}`, "en");
    const fr = (faculty: string) =>
      facultyFromHeading(`Les cours en biologie (BIO) sont offerts par ${faculty}`, "fr");
    expect(en("the  Faculty of Science.")).toBe("Faculty of Science");
    expect(en("the Telfer School of Management")).toBe("Telfer School of Management");
    expect(fr("la Faculté de génie")).toBe("Faculté de génie");
    expect(fr("l’École de gestion Telfer")).toBe("École de gestion Telfer");
  });

  it("is null when the heading names no faculty", () => {
    expect(facultyFromHeading("Some other heading", "en")).toBeNull();
    expect(facultyFromHeading("", "fr")).toBeNull();
  });
});

describe("facultyId", () => {
  it("is the same for every way to write a faculty", () => {
    for (const name of ["Science", "Faculty of Science", "the Faculty of Sciences"]) {
      expect(facultyId(name)).toBe("science");
    }
    expect(facultyId("Telfer School of Management")).toBe("telfer-school-of-management");
    expect(facultyId("School of Information Studies")).toBe("information-studies");
    expect(facultyId("  ")).toBeNull();
  });
});
