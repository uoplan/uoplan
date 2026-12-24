/** "13:30", "13h30", "1330" or "13" → minutes since midnight. Null when it is not a time. */
export function minutesOf(typed: string): number | null {
  const [, hours, minutes = "0"] = /^(\d{1,2})\s*[:h.]?\s*(\d{2})?$/.exec(typed.trim()) ?? [];
  if (!hours || Number(hours) > 23 || Number(minutes) > 59) return null;
  return Number(hours) * 60 + Number(minutes);
}
