/** What a student needs to enrol in a timetable: a list to copy, or a command to run. */

import type { CourseCode, Section, TermId } from "@uoplan/data/schema";
import { toBase64Url } from "./base64url.ts";

export interface EnrolCourse {
  code: CourseCode;
  /** The sections taken, one of each type. */
  sections: Pick<Section, "id" | "type" | "crn">[];
}

/** Our data tells sections with the same name apart as "A00", "A00-2"… The school does not. */
const schoolId = (id: string): string => id.replace(/-\d+$/, "");

/** One course per paragraph, with a line per section: "LEC A00", or "LEC A (CRN 30123)". */
export function enrolText(courses: EnrolCourse[]): string {
  return courses
    .map(({ code, sections }) =>
      [
        code,
        ...sections.map(
          ({ type, id, crn }) => `${type} ${schoolId(id)}${crn ? ` (CRN ${crn})` : ""}`,
        ),
      ].join("\n"),
    )
    .join("\n\n");
}

/**
 * The command that makes our command-line tool (`apps/cli`) enrol in these
 * sections. Its argument is the protobuf message `SchedulePayload`:
 *
 *     SchedulePayload  { uint32 term_id = 1; repeated CourseSelection courses = 2; }
 *     CourseSelection  { string course_code = 1; repeated SectionSelection sections = 2; }
 *     SectionSelection { string component = 1; string section = 2; }
 */
export function enrolCommand(term: TermId, courses: EnrolCourse[]): string {
  const payload = [
    1 << 3,
    ...varint(Number(term)),
    ...courses.flatMap(({ code, sections }) =>
      field(2, [
        ...text(1, code.replaceAll(" ", "")),
        ...sections.flatMap(({ type, id }) =>
          field(2, [...text(1, type), ...text(2, schoolId(id))]),
        ),
      ]),
    ),
  ];
  return `uoplan run ${toBase64Url(Uint8Array.from(payload))}`;
}

/** Seven bits per byte, lowest first; the top bit says that more follow. */
function varint(value: number): number[] {
  return value < 0x80 ? [value] : [(value & 0x7f) | 0x80, ...varint(value >>> 7)];
}

/** A string or a nested message. */
const field = (id: number, bytes: number[]): number[] => [
  (id << 3) | 2,
  ...varint(bytes.length),
  ...bytes,
];

const text = (id: number, value: string): number[] =>
  field(id, [...new TextEncoder().encode(value)]);
