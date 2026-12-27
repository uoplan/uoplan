/** Draws a timetable as the picture of a link preview: 1200 by 630, always in the light colours. */

import { classSlots, COLORS, daysShown, hoursShown } from "@uoplan/planner";
import type { ClassSlot, Snapshots } from "@uoplan/planner";
import type { Term } from "@uoplan/data/schema";
import { SCHOOLS } from "@uoplan/data/school";
import type { SharedTimetable } from "@uoplan/exchange/share";
import { escape } from "../share.js";
import { termName, WORDS } from "./text.js";
import type { Language } from "./text.js";

/** The colours of the site (`apps/web/src/ui/styles.css`): of a class, and of the text on it. */
const CLASS_COLORS = [
  ["#d9e5ff", "#12337f"],
  ["#d5f2e3", "#0c4a2f"],
  ["#ffe3d3", "#74290a"],
  ["#ebddff", "#46208a"],
  ["#ffedb8", "#5c4000"],
  ["#ffd9e6", "#7c1440"],
  ["#c6eeee", "#0b4a50"],
  ["#dde2ea", "#2c384a"],
];
const [BACK, PANEL, INK, MUTE, LINE] = ["#f3f5f8", "#fff", "#14181f", "#5a6472", "#e3e7ed"];

const LOGO = `<g transform="translate(60 52) scale(1.7)"><g transform="rotate(12 20 22)" stroke-width="3.2" stroke-linejoin="round"><path d="M19.01 9.9L20.99 9.9L23.98 16.1L16.02 16.1z" fill="#FFB92E" stroke="#FFB92E"/><path d="M14.09 20.1L20.1 20.1L20.1 25.7L11.38 25.7z" fill="#FF7A59" stroke="#FF7A59"/><path d="M24.3 20.1L25.91 20.1L28.62 25.7L24.3 25.7z" fill="#4C7DFF" stroke="#4C7DFF"/><path d="M9.45 29.7L13.6 29.7L13.6 35.6L6.59 35.6z" fill="#4C7DFF" stroke="#4C7DFF"/><path d="M17.8 29.7L24.3 29.7L24.3 35.6L17.8 35.6z" fill="#2DBE8B" stroke="#2DBE8B"/><path d="M28.5 29.7L30.55 29.7L33.41 35.6L28.5 35.6z" fill="#F582BE" stroke="#F582BE"/><circle cx="20" cy="5" r="3.8" fill="#FF7A59"/></g></g>`;

/** Where the week goes, inside its card. */
const WEEK = { left: 474, right: 1150, top: 92, bottom: 584 };

function write(x: number, y: number, size: number, color: string, words: string, bold = true) {
  const weight = bold ? 700 : 500;
  return `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${color}">${escape(words)}</text>`;
}

/** At most `most` lines of about `length` letters. */
export function wrap(words: string, length: number, most: number): string[] {
  const lines = [""];
  for (const word of words.trim().split(/\s+/)) {
    const line = `${lines.at(-1)} ${word}`.trim();
    if (line.length <= length || lines.at(-1) === "") lines[lines.length - 1] = line;
    else lines.push(word);
  }
  const kept = lines.slice(0, most);
  if (lines.length > most) kept[most - 1] += "…";
  return kept.map((line) => (line.length > length + 1 ? `${line.slice(0, length)}…` : line));
}

/** The font has the letters of European languages only. */
const canWrite = (words: string): boolean => /^[ -~\u00a0-\u017f\u2010-\u2026]+$/.test(words);

const clock = (minutes: number): string =>
  `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;

function drawWeek(slots: ClassSlot[], colorOf: (code: string) => string[], days: string[]): string {
  const { left, right, top, bottom } = WEEK;
  const shown = daysShown(slots);
  const [from, to] = hoursShown(slots);
  const width = (right - left) / shown.length;
  const y = (minutes: number) => top + ((minutes - from) / (to - from)) * (bottom - top);
  const drawn: string[] = [];
  for (let hour = from; hour <= to; hour += 120) {
    drawn.push(`<path d="M${left} ${y(hour)}H${right}" stroke="${LINE}" stroke-width="1.5"/>`);
    drawn.push(write(left - 50, y(hour) + 5, 15, MUTE, clock(hour), false));
  }
  for (const day of shown) drawn.push(write(left + day * width + 8, 72, 19, MUTE, days[day]));
  for (const { course, day, start, end, lane, lanes } of slots) {
    const [fill, ink] = colorOf(course);
    const wide = (width - 6) / lanes;
    const box = { x: left + day * width + 3 + lane * wide, w: wide - 3, h: y(end) - y(start) - 3 };
    const size = Math.min(20, box.w / 5.6);
    // Its own picture, so that nothing is written past its edges.
    drawn.push(
      `<svg x="${box.x}" y="${y(start) + 1.5}" width="${box.w}" height="${box.h}">`,
      `<rect width="${box.w}" height="${box.h}" rx="9" fill="${fill}"/>${write(8, size + 5, size, ink, course)}</svg>`,
    );
  }
  return drawn.join("");
}

export function drawPreview(
  { school, timetable, title, term: id }: SharedTimetable,
  term: Term,
  snapshots: Snapshots,
  language: Language,
): string {
  const words = WORDS[language];
  const codes = Object.keys(timetable);
  const colorOf = (code: string) => CLASS_COLORS[codes.indexOf(code) % COLORS];
  const credits = codes.reduce((sum, code) => sum + (snapshots[code]?.credits ?? 0), 0);
  const name = termName(id, language);
  const heading = title && canWrite(title) ? title : name;
  const lines = wrap(heading, 14, 3);
  const below = 198 + lines.length * 48;
  const facts = [
    heading === name ? SCHOOLS[school].shortName : `${name} · ${SCHOOLS[school].shortName}`,
    `${words.courses(codes.length)} · ${words.credits(credits)}`,
  ];
  const chips = codes.slice(0, 8).map((code, i) => {
    const [fill, ink] = colorOf(code);
    const [x, y] = [60 + (i % 2) * 158, below + 74 + Math.floor(i / 2) * 50];
    return `<rect x="${x}" y="${y}" width="148" height="40" rx="10" fill="${fill}"/>${write(x + 14, y + 27, 20, ink, code)}`;
  });
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" font-family="Figtree">`,
    `<rect width="1200" height="630" fill="${BACK}"/>`,
    LOGO,
    write(140, 103, 36, INK, "uoPlan"),
    ...lines.map((line, i) => write(60, 202 + i * 48, 42, INK, line)),
    ...facts.map((fact, i) => write(60, below + 14 + i * 34, 24, MUTE, fact, false)),
    ...chips,
    `<rect x="404" y="30" width="766" height="570" rx="26" fill="${PANEL}"/>`,
    drawWeek(classSlots(term, timetable, snapshots), colorOf, words.days),
    "</svg>",
  ].join("");
}
