/**
 * "Smith, John" → "John Smith", as on RateMyProfessors. The timetable has both orders, and
 * now and then a name without capitals; names with some ("MacNeil") stay as they are.
 */
export function firstNameFirst(raw: string): string {
  const name = raw.trim();
  const comma = name.indexOf(",");
  const ordered = comma < 0 ? name : `${name.slice(comma + 1)} ${name.slice(0, comma)}`;
  return ordered
    .trim()
    .split(/\s+/)
    .map((word) =>
      word === word.toLowerCase() ? word.charAt(0).toUpperCase() + word.slice(1) : word,
    )
    .join(" ");
}
