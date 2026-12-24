import { realInstructors } from "../../../schedules/instructors.ts";
import { spanDates, withoutRepeats } from "../../../schedules/meetings.ts";
import type {
  ComponentSection,
  CourseSchedule,
  DateRange,
  MeetingTime,
  SchedulesData,
} from "../../../schedules/types.ts";
import type { CarletonSection } from "./parseCourseSearch.ts";

/** Codes shared with uOttawa mean the same there. */
const COMPONENTS: Record<string, string> = {
  Capstone: "CAP",
  Comprehensive: "CMP",
  "Directed Studies": "DIR",
  "Discussion Group": "DGD",
  "Field Course": "FLD",
  "Field Placement": "FPL",
  "Film Screening": "FLM",
  "Honours Essay": "HES",
  "Independent Study": "IND",
  Laboratory: "LAB",
  Lecture: "LEC",
  "Masters Thesis": "MTH",
  "Non-Term Credit": "NTC",
  Other: "OTH",
  "PhD Thesis": "PTH",
  Practical: "PRA",
  Practicum: "PRA",
  "Problem Analysis": "PRB",
  Recitation: "RCT",
  "Research Essay": "RES",
  "Research Project": "RPR",
  Seminar: "SEM",
  Studio: "STU",
  Test: "TST",
  Tutorial: "TUT",
  "Work Term": "STG",
  Workshop: "WKS",
};

function componentCode(scheduleType: string): string {
  // An unknown type keeps its whole name, so that two types never share a code.
  return (
    COMPONENTS[scheduleType] ??
    (scheduleType.toUpperCase().replaceAll(/[^A-Z0-9]+/g, "_") || "UNKNOWN")
  );
}

function status(label: string): string | null {
  if (label === "Open") return "open";
  if (label === "Registration Closed") return "closed";
  if (label === "Waitlist Open") return "waitlist";
  if (label.startsWith("Full") || label === "Waitlist Full") return "full";
  console.error(`Unknown Carleton section status "${label}".`);
  return null;
}

function meetingDates(meeting: CarletonSection["meetings"][number]): DateRange | null {
  return meeting.startDate && meeting.endDate ? [meeting.startDate, meeting.endDate] : null;
}

function meetingTimes(section: CarletonSection): MeetingTime[] {
  return section.meetings.flatMap((meeting) => {
    const { startMinutes, endMinutes } = meeting;
    if (startMinutes === null || endMinutes === null) return [];
    return meeting.days.map((day) => ({
      day,
      startMinutes,
      endMinutes,
      virtual: section.online,
      instructor: section.instructor,
      meetingDates: meetingDates(meeting),
    }));
  });
}

function toComponentSection(section: CarletonSection, component: string): ComponentSection {
  const times = withoutRepeats(meetingTimes(section));
  return {
    section: `${section.section}-${component}`,
    sectionCode: section.section,
    component,
    session: null,
    times,
    status: status(section.status),
    online: section.online || undefined,
    instructors: realInstructors(section.instructor ? [section.instructor] : []),
    crn: section.crn,
    links: section.links.length > 0 ? section.links : undefined,
    dates: times.length === 0 ? spanDates(section.meetings.map(meetingDates)) : undefined,
    note: section.sectionInformation ?? undefined,
  };
}

function sortSections(a: ComponentSection, b: ComponentSection): number {
  return (a.sectionCode ?? "").localeCompare(b.sectionCode ?? "", "en", { numeric: true });
}

export function toSchedulesData(termId: string, sections: CarletonSection[]): SchedulesData {
  const byCourse = new Map<string, CarletonSection[]>();
  for (const section of sections) {
    const same = byCourse.get(section.courseCode);
    if (same) same.push(section);
    else byCourse.set(section.courseCode, [section]);
  }

  const schedules = [...byCourse.values()].map((courseSections): CourseSchedule => {
    const [{ subject, catalogNumber, courseCode, title }] = courseSections;
    // Special topics courses give each section its own title.
    const hasTopics = courseSections.some((section) => section.title !== title);
    const components: CourseSchedule["components"] = {};
    for (const section of courseSections) {
      const component = componentCode(section.scheduleType);
      const topic = (hasTopics && section.title) || undefined;
      (components[component] ??= []).push({ ...toComponentSection(section, component), topic });
    }
    for (const list of Object.values(components)) list.sort(sortSections);
    return {
      subject,
      catalogNumber,
      courseCode,
      title: title || null,
      timeZone: "America/Toronto",
      components,
    };
  });
  schedules.sort((a, b) => a.courseCode.localeCompare(b.courseCode));

  return {
    termId,
    totalCourses: schedules.length,
    totalWithSchedules: schedules.length,
    schedules,
  };
}
