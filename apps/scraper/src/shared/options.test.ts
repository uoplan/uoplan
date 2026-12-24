import { describe, expect, it } from "vitest";
import { readOptions } from "./options.ts";

describe("readOptions", () => {
  it("reads the step and takes the first school by default", () => {
    const { step, options } = readOptions(["catalogue", "--force"]);
    expect(step).toBe("catalogue");
    expect(options).toMatchObject({ school: "uottawa", force: true, stats: false });
  });

  it.each([[["--school=carleton"]], [["--school", "carleton"]], [["--", "--school=carleton"]]])(
    "reads the school from %j",
    (args) => {
      expect(readOptions(["terms", ...args]).options.school).toBe("carleton");
    },
  );

  it("rejects an unknown school and says which there are", () => {
    expect(() => readOptions(["terms", "--school=waterloo"])).toThrow(
      'There is no school "waterloo", only uottawa and carleton.',
    );
  });

  it("rejects a flag it does not know", () => {
    expect(() => readOptions(["terms", "--forse"])).toThrow("--forse");
  });

  it("reads the action, a list of terms and counts", () => {
    const { step, options } = readOptions([
      "feedback",
      "fetch",
      "--terms=2261, 2265",
      "--max-reports=5",
    ]);
    expect(step).toBe("feedback");
    expect(options).toMatchObject({ action: "fetch", terms: ["2261", "2265"], maxReports: 5 });
    expect(() => readOptions(["feedback", "--concurrency=0"])).toThrow("whole number");
  });
});
