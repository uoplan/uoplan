/** The geometry of a line chart. */

export interface Spot {
  x: number;
  y: number;
}

const round = (n: number) => Math.round(n * 10) / 10;

/** A smooth line through every spot that never goes above or below its neighbours. */
export function smoothPath(spots: readonly Spot[]): string {
  if (spots.length === 0) return "";
  const slopes = spots.slice(1).map((s, i) => (s.y - spots[i].y) / (s.x - spots[i].x));
  const tangents = spots.map((_, i) => {
    const before = slopes[i - 1] ?? slopes[i] ?? 0;
    const after = slopes[i] ?? before;
    // Flat at every peak and dip; elsewhere the gentler of the two slopes counts most.
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  const parts = spots.slice(1).map((end, i) => {
    const start = spots[i];
    const third = (end.x - start.x) / 3;
    return [
      `C${round(start.x + third)} ${round(start.y + tangents[i] * third)}`,
      `${round(end.x - third)} ${round(end.y - tangents[i + 1] * third)}`,
      `${round(end.x)} ${round(end.y)}`,
    ].join(" ");
  });
  return `M${round(spots[0].x)} ${round(spots[0].y)}${parts.join("")}`;
}

/** Whole numbers for the scale, from just below the lowest value to just above the highest. */
export function scaleSteps(values: readonly number[], most: number): number[] {
  let low = Math.floor(Math.min(...values));
  let high = Math.min(most, Math.ceil(Math.max(...values)));
  // Less than two steps would make small changes look large.
  while (high - low < 2) {
    if (high < most) high++;
    else low--;
  }
  return Array.from({ length: high - low + 1 }, (_, i) => low + i);
}
