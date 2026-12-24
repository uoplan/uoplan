import { readJsonIfPresent } from "../../../shared/json.ts";
import { dataPath } from "../../../shared/paths.ts";
import { normalizeCode } from "./distribution.ts";

interface FeedbackSection {
  section: string;
  professor: string;
}

interface FeedbackCourse {
  code: string;
  sections: FeedbackSection[];
}

type FeedbackFile = FeedbackCourse[];

export function feedbackKey(termId: number, code: string, section: string): string {
  return `${termId}|${normalizeCode(code)}|${section.trim().toUpperCase()}`;
}

/**
 * Who taught each section, by `feedbackKey`, from the titles of the survey reports. Sections
 * can have several professors, and terms can have no surveys. The files are large (about
 * 40 MB), so they are read one after the other.
 */
export async function buildFeedbackProfIndex(
  termIds: Iterable<number>,
): Promise<Map<string, string[]>> {
  const index = new Map<string, string[]>();
  const unique = [...new Set(termIds)].sort((a, b) => a - b);

  for (const termId of unique) {
    const file = dataPath("uottawa", "feedback", `feedback.${termId}.json`);
    const data = (await readJsonIfPresent<FeedbackFile>(file)) ?? [];
    for (const course of data) {
      if (!course?.code || !Array.isArray(course.sections)) continue;
      for (const section of course.sections) {
        const professor = section?.professor?.trim();
        if (!professor || !section.section) continue;
        const key = feedbackKey(termId, course.code, section.section);
        const names = index.get(key);
        if (names) {
          if (!names.includes(professor)) names.push(professor);
        } else {
          index.set(key, [professor]);
        }
      }
    }
  }

  return index;
}
