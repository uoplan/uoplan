import type { SchoolId } from "@uoplan/data/school";
import { carleton } from "./carleton/index.ts";
import type { SchoolScraper } from "./types.ts";
import { uottawa } from "./uottawa/index.ts";

export const SCRAPERS: Record<SchoolId, SchoolScraper> = { uottawa, carleton };
