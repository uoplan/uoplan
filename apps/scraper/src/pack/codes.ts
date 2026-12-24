export function courseCode(raw: string): string {
  const match = /^([a-z]{3,4})\s*(\d{4,5}[a-z]?)$/i.exec(raw.trim());
  return match ? `${match[1].toUpperCase()} ${match[2].toUpperCase()}` : raw.trim();
}

export function splitCode(code: string): [subject: string, number: string] {
  const space = code.indexOf(" ");
  return space < 0 ? [code, ""] : [code.slice(0, space), code.slice(space + 1)];
}

/** Drops empty values at the end of a row, which readers treat as absent. */
export function trimRow<T extends unknown[]>(row: T): T {
  let end = row.length;
  while (end > 0 && (row[end - 1] === undefined || row[end - 1] === 0)) end--;
  return row.slice(0, end) as T;
}
