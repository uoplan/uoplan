/**
 * Lets the words of a pattern be in any case while course codes beside them stay in capitals:
 * the flag `i` would read "all 2000-level" as a course. Leaves escapes and [classes] alone.
 */
export function anyCase(pattern: string): string {
  return pattern.replaceAll(/\\.|\[[^\]]*\]|[A-Za-z]/g, (part) =>
    /^[A-Za-z]$/.test(part) ? `[${part.toLowerCase()}${part.toUpperCase()}]` : part,
  );
}
