import { extractCourseCodes } from "../shared/text.ts";
import type { ProgramRequirement } from "./schema.ts";
import {
  extractDisciplines,
  parseCreditRequirement,
  parseLevelsFromClause,
} from "./prerequisites.ts";

/** The levels a text names, also in "from the 3000-4000 level". */
function levelsIn(text: string): number[] | undefined {
  const spelled = text.replaceAll(/\b([1-6])000 ?[-–/] ?([1-6])000\b/g, (range, from, to) => {
    const levels: string[] = [];
    for (let level = Number(from); level <= Number(to); level++) levels.push(`${level}000`);
    return levels.length > 0 ? levels.join(" or ") : range;
  });
  return parseLevelsFromClause(spelled.replace(/\bfrom the (?=[1-6]000\b)/, "at the "));
}

/**
 * The levels of the courses, as in "at the 3000 or 4000 level", if they apply to all of the
 * credits. "Of which at least 12 units must be at the 3000 level" says less than that, and is
 * left out.
 */
function wholeRequirementLevels(text: string): number[] | undefined {
  const levels = levelsIn(text);
  if (!levels) return undefined;
  const levelClause = text.match(/\b(?:at the|de niveau|au niveau)\b/i);
  const before = levelClause ? text.slice(0, levelClause.index ?? 0) : text;
  if (/\bof which\b|\bat least\b|\bdont\b|\bau moins\b|\bparmi\b/i.test(before)) {
    return undefined;
  }
  return levels;
}

export function parseElectiveRequirement(text: string, credits?: number): ProgramRequirement {
  const trimmed = text.replace(/^\s*(and|or)\s+/i, "").trim();

  const effectiveCredits = credits ?? parseCreditRequirement(trimmed);
  // Level constraints on a discipline-less elective ("… at the 3000 or 4000
  // level") are otherwise dropped; capture them so candidate resolution can
  // narrow the pool. Discipline-bearing branches keep using `disciplineLevels`.
  const fallbackLevels = wholeRequirementLevels(trimmed);

  if (/free elective/i.test(trimmed)) {
    return {
      type: "free_elective",
      title: trimmed,
      credits: effectiveCredits,
      ...(fallbackLevels ? { levels: fallbackLevels } : {}),
    };
  }

  const orParts = trimmed
    .split(/;\s*or\s+/i)
    .map((s) => s.trim())
    .filter(Boolean);
  if (orParts.length > 1) {
    const allSubsequentLackCredits = orParts
      .slice(1)
      .every((p) => parseCreditRequirement(p) == null);

    if (allSubsequentLackCredits) {
      // Subsequent parts have no credit spec of their own — they share the same credit pool.
      // Collect all disciplines/courses from every part into a single pick.
      const allOptions: ProgramRequirement[] = [];
      for (const part of orParts) {
        const p = part.replace(/^\s*(and|or)\s+/i, "").trim();
        const partDisciplines = extractDisciplines(p);
        const partLevels = levelsIn(p);
        const partCourses = extractCourseCodes(p);
        for (const d of partDisciplines) {
          allOptions.push({
            type: "discipline_elective",
            title: `Any ${d}${partLevels ? ` at ${partLevels.join(" or ")} level` : ""}`,
            disciplineLevels: [{ discipline: d, levels: partLevels }],
          });
        }
        for (const c of partCourses) {
          allOptions.push({ type: "course", code: c });
        }
      }
      if (allOptions.length === 1) {
        return { ...allOptions[0], credits: effectiveCredits, title: trimmed };
      }
      if (allOptions.length > 1) {
        return { type: "pick", title: trimmed, credits: effectiveCredits, options: allOptions };
      }
      // Fall through to or_group if no disciplines/courses found in any part
    }

    return {
      type: "or_group",
      title: "or",
      options: orParts.map((p) => parseElectiveRequirement(p, credits)),
    };
  }

  // Anything named after "excluding" / "other than" must not become an option.
  const [included, ...excluded] = trimmed.split(
    /\b(?:excluding|except(?:ing)?|other than|à l['’]exception d[eu]|sauf)(?![a-zé])/i,
  );
  const excludedDisciplines = extractDisciplines(excluded.join(" "));
  const disciplines = extractDisciplines(included);
  const explicitCourses = extractCourseCodes(included);
  const onlyExcludes = disciplines.length === 0 && explicitCourses.length === 0;

  if (
    /non[- ]/i.test(trimmed) ||
    (onlyExcludes && excludedDisciplines.length > 0 && !/Faculty of/.test(trimmed))
  ) {
    const exclusions: string[] = [];
    if (/computing|computer/i.test(trimmed)) exclusions.push("CEG", "CSI", "SEG", "ELG");
    if (/mathematic/i.test(trimmed)) exclusions.push("MAT");
    exclusions.push(...excludedDisciplines.filter((d) => !exclusions.includes(d)));
    return {
      type: "non_discipline_elective",
      title: trimmed,
      credits: effectiveCredits,
      excluded_disciplines: exclusions.length > 0 ? exclusions : undefined,
      ...(fallbackLevels ? { levels: fallbackLevels } : {}),
    };
  }

  if (/Faculty of/i.test(trimmed)) {
    // Capture the faculty's proper name ("Faculty of Health Sciences") so candidate
    // resolution can restrict the pool to that faculty's disciplines. We grab the
    // run of capitalized words after "Faculty of", stopping at the first lowercase
    // word ("courses", "at", "level") or punctuation.
    const facultyMatch = trimmed.match(
      /Faculty of\s+([A-Z][A-Za-z]*(?:\s+(?:and\s+)?[A-Z][A-Za-z]*)*)/,
    );
    return {
      type: "faculty_elective",
      title: trimmed,
      credits: effectiveCredits,
      ...(facultyMatch ? { faculty: `Faculty of ${facultyMatch[1].trim()}` } : {}),
      ...(fallbackLevels ? { levels: fallbackLevels } : {}),
    };
  }
  if (/in science/i.test(trimmed)) {
    return {
      type: "faculty_elective",
      title: trimmed,
      credits: effectiveCredits,
      faculty: "Science",
      ...(fallbackLevels ? { levels: fallbackLevels } : {}),
    };
  }

  const levels = levelsIn(trimmed);

  if (disciplines.length > 0 || explicitCourses.length > 0) {
    const options: ProgramRequirement[] = [];

    for (const d of disciplines) {
      options.push({
        type: "discipline_elective",
        title: `Any ${d}${levels ? ` at ${levels.join(" or ")} level` : ""}`,
        disciplineLevels: [{ discipline: d, levels }],
      });
    }

    for (const c of explicitCourses) {
      options.push({ type: "course", code: c });
    }

    if (options.length === 1) {
      return { ...options[0], credits: effectiveCredits, title: trimmed };
    }

    return {
      type: "pick",
      title: trimmed,
      credits: effectiveCredits,
      options,
    };
  }

  return {
    type: "elective",
    title: trimmed,
    credits: effectiveCredits,
    ...(fallbackLevels ? { levels: fallbackLevels } : {}),
  };
}

export function parseUnits(text: string): number | undefined {
  const match = text.match(/(\d+(?:\.\d+)?)/);
  if (match) return parseFloat(match[1]);
  return undefined;
}

export function processRequirements(reqs: ProgramRequirement[]): ProgramRequirement[] {
  const cleaned = reqs.map((r) => {
    const newR: ProgramRequirement = { ...r };
    if (newR.type === "group" && (!newR.options || newR.options.length === 0)) {
      newR.type = "elective";
      delete newR.options;
    }
    if (newR.options && newR.options.length === 0) {
      delete newR.options;
    }
    const withoutUndefined = Object.fromEntries(
      Object.entries(newR).filter(([, value]) => value !== undefined),
    );
    return withoutUndefined as ProgramRequirement;
  });

  const foldedOptions: ProgramRequirement[] = [];
  let currentOptionsGroup: ProgramRequirement | null = null;
  let currentOptionList: ProgramRequirement[] | null = null;
  // Whether the current option branch is "indented-style": its header (and
  // therefore its children) are visually indented in the source table. When
  // true, the end of indentation marks the end of the option (and the whole
  // options group). Flat-style options (no indentation) instead rely on the
  // next section as their boundary.
  let currentOptionIndented = false;

  const isOptionHeader = (r: ProgramRequirement): boolean =>
    !!r.title && /^(?:option|opiton)\b/i.test(r.title.trim());

  const startOptionBranch = (r: ProgramRequirement): ProgramRequirement[] => {
    if (!currentOptionsGroup) {
      currentOptionsGroup = {
        type: "options_group",
        title: "Options",
        options: [],
      };
      foldedOptions.push(currentOptionsGroup);
    }

    currentOptionIndented = !!r.indented;

    const optionList: ProgramRequirement[] = [];
    currentOptionsGroup.options!.push({
      type: "and",
      title: r.title,
      options: optionList,
    });
    return optionList;
  };

  const closeOptionsGroup = (): void => {
    currentOptionsGroup = null;
    currentOptionList = null;
    currentOptionIndented = false;
  };

  for (let i = 0; i < cleaned.length; i++) {
    const r = cleaned[i];

    if (
      (r.type === "elective" || r.type === "group" || r.type === "section") &&
      r.title &&
      r.title.toLowerCase().includes("option from the following")
    ) {
      currentOptionsGroup = {
        type: "options_group",
        title: r.title,
        ...(r.credits != null ? { credits: r.credits } : {}),
        options: [],
      };
      currentOptionList = null;
      currentOptionIndented = false;
      foldedOptions.push(currentOptionsGroup);
      continue;
    }

    if (isOptionHeader(r) && (r.type === "section" || currentOptionsGroup)) {
      currentOptionList = startOptionBranch(r);
      continue;
    }

    if (currentOptionList !== null) {
      const optionList = currentOptionList;
      if (r.type === "section") {
        closeOptionsGroup();
        foldedOptions.push(r);
      } else if (currentOptionIndented && !r.indented && optionList.length > 0) {
        // The option's children are indented; this non-indented requirement is
        // outside the option (and the whole options group).
        closeOptionsGroup();
        foldedOptions.push(r);
      } else {
        // Only the headers are indented when the first row of an option is not.
        if (!r.indented) currentOptionIndented = false;
        optionList.push(r);
      }
    } else {
      foldedOptions.push(r);
    }
  }

  const foldedSections: ProgramRequirement[] = [];
  let sectionStack: ProgramRequirement[] = [];
  const indentedSections = new Set<ProgramRequirement>();

  const isYearSection = (title: string): boolean => /^years?\b/i.test(title.trim());
  const isTermSection = (title: string): boolean =>
    /\b(?:fall|winter|spring|summer)\s+term\b/i.test(title);
  const isUnitParentSection = (title: string): boolean =>
    /\(\d+(?:\.\d+)?\s*(?:course\s*)?units?\)$/i.test(title.trim());
  const isChildSection = (
    parentTitle: string | undefined,
    childTitle: string | undefined,
  ): boolean => {
    if (!parentTitle || !childTitle) return false;
    if (isYearSection(parentTitle)) return isTermSection(childTitle);
    if (/^home university\b/i.test(parentTitle.trim())) return isTermSection(childTitle);
    if (isUnitParentSection(parentTitle)) return !isUnitParentSection(childTitle);
    return false;
  };

  for (let i = 0; i < foldedOptions.length; i++) {
    const r = foldedOptions[i];

    if (r.type === "section") {
      if (r.title && r.title.toLowerCase() === "or") {
        const currentContainer =
          sectionStack.length > 0 ? sectionStack[sectionStack.length - 1].options! : foldedSections;
        const last = currentContainer.pop();
        const orGroup: ProgramRequirement = {
          type: "or_group",
          options: last ? [last] : [],
        };
        currentContainer.push(orGroup);
        const alternative: ProgramRequirement = { type: "and", title: "Alternative", options: [] };
        orGroup.options!.push(alternative);
        sectionStack = [...sectionStack, alternative];
      } else {
        const nextSection: ProgramRequirement = {
          type: "and",
          title: r.title,
          options: [],
        };

        if (r.indented) indentedSections.add(nextSection);
        let parentIndex = -1;
        if (r.indented && sectionStack.length > 0) {
          // Indented headings one after the other are next to each other.
          const parent = sectionStack.findLastIndex((section) => !indentedSections.has(section));
          parentIndex = Math.max(0, parent);
        } else {
          for (let j = sectionStack.length - 1; j >= 0; j--) {
            if (isChildSection(sectionStack[j].title, r.title)) {
              parentIndex = j;
              break;
            }
          }
        }

        if (parentIndex >= 0) {
          sectionStack = sectionStack.slice(0, parentIndex + 1);
          sectionStack[parentIndex].options!.push(nextSection);
          sectionStack.push(nextSection);
        } else {
          foldedSections.push(nextSection);
          sectionStack = [nextSection];
        }
      }
    } else if (sectionStack.length > 0) {
      sectionStack[sectionStack.length - 1].options!.push(r);
    } else {
      foldedSections.push(r);
    }
  }

  return foldedSections;
}
