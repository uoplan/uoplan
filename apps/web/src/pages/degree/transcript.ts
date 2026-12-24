/** Reads a transcript into what the degree keeps. Loaded only when a file is chosen. */

import type { SchoolData } from "@uoplan/data";
import { readTranscript } from "@uoplan/exchange/transcript";
import type { Transcript } from "@uoplan/exchange/transcript";
import type { Degree, PassedCourse } from "@uoplan/planner";
import { matchPrograms } from "../../app/programs.ts";
import { keyOfId } from "../../app/termKeys.ts";

type FromTranscript = Pick<Degree, "programs" | "passed" | "later"> & { year?: number };

/** Null when no course is found, so it is probably another document. */
export async function importTranscript(
  data: SchoolData,
  file: File,
): Promise<FromTranscript | null> {
  const transcript = await readTranscript(await file.arrayBuffer());
  return transcript.courses.length > 0 ? fromTranscript(data, transcript) : null;
}

export async function fromTranscript(
  data: SchoolData,
  { courses, program, startYear }: Transcript,
): Promise<FromTranscript> {
  const passed = new Map<string, PassedCourse>();
  const later: Degree["later"] = {};
  for (const [i, { code, term, credits, status }] of courses.entries()) {
    const when = term && keyOfId(term);
    if (status === "failed") continue;
    if (status === "inProgress") {
      if (when) (later[when] ??= []).push(code);
      continue;
    }
    // "OPT 1XXX" can be there several times, and each counts.
    const key = code.endsWith("XXX") ? `${code} ${i}` : code;
    passed.set(key, { code, ...(when && { when }), ...(credits !== undefined && { credits }) });
  }
  const year = startYear;
  const programs = year && program ? matchPrograms(await data.programs(year), program) : [];
  return { programs, passed: [...passed.values()], later, year };
}
