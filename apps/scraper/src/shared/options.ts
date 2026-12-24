import { parseArgs } from "node:util";
import { SCHOOLS } from "@uoplan/data/school";
import type { SchoolId } from "@uoplan/data/school";

export interface Options {
  school: SchoolId;
  /** What to do within the step: `feedback login`. */
  action?: string;
  /** Do again what is already there. */
  force: boolean;
  /** Only these terms. */
  terms?: string[];
  /** Only this subject, such as "CSI". */
  subject?: string;
  /** With `subject`, only this course number. */
  number?: string;
  /** feedback: also read every report, for the answers to each question. */
  stats: boolean;
  maxReports?: number;
  concurrency?: number;
  reportConcurrency?: number;
  /** pack: the folder to write to, instead of the site's. */
  out?: string;
}

function isSchool(id: string): id is SchoolId {
  return Object.hasOwn(SCHOOLS, id);
}

function count(name: string, value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) throw new Error(`--${name} needs a whole number above 0.`);
  return n;
}

/** Reads `<step> [action] --school=<id> …`. */
export function readOptions(args: readonly string[]): { step?: string; options: Options } {
  const { values, positionals } = parseArgs({
    // `pnpm run x -- --flag` hands over the `--` as well.
    args: args.filter((arg) => arg !== "--"),
    allowPositionals: true,
    options: {
      school: { type: "string", default: "uottawa" },
      force: { type: "boolean", default: false },
      terms: { type: "string" },
      subject: { type: "string" },
      number: { type: "string" },
      stats: { type: "boolean", default: false },
      "max-reports": { type: "string" },
      concurrency: { type: "string" },
      "report-concurrency": { type: "string" },
      out: { type: "string" },
      // Read by `shared/cache.ts`.
      "use-cache": { type: "boolean" },
      "write-cache": { type: "boolean" },
    },
  });
  const { school } = values;
  if (!isSchool(school)) {
    throw new Error(`There is no school "${school}", only ${Object.keys(SCHOOLS).join(" and ")}.`);
  }
  const terms = values.terms?.split(",").flatMap((term) => term.trim() || []);
  const [step, action] = positionals;
  return {
    step,
    options: {
      school,
      action,
      force: values.force,
      terms: terms?.length ? terms : undefined,
      subject: values.subject?.toUpperCase(),
      number: values.number?.toUpperCase(),
      stats: values.stats,
      maxReports: count("max-reports", values["max-reports"]),
      concurrency: count("concurrency", values.concurrency),
      reportConcurrency: count("report-concurrency", values["report-concurrency"]),
      out: values.out,
    },
  };
}
