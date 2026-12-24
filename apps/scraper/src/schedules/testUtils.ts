/** Small repeatable random numbers (mulberry32), so a failing case can be run again. */
export function seededRandom(seed: number): (below: number) => number {
  let state = seed;
  return (below) => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 2 ** 32) * below);
  };
}

const JUNK = ["<", ">", "'", '"', "<a href='", "<!--", "</table>", "</td>", "<br>", "&", "\0", "$"];

/** Damage HTML the way a cut-off or badly written page would. */
export function mutate(html: string, random: (below: number) => number): string {
  const at = random(html.length);
  const end = at + 1 + random(80);
  switch (random(4)) {
    case 0:
      return html.slice(0, at);
    case 1:
      return html.slice(0, at) + html.slice(end);
    case 2:
      return html.slice(0, at) + JUNK[random(JUNK.length)] + html.slice(at);
    default:
      return html.slice(0, at) + JUNK[random(JUNK.length)] + html.slice(end);
  }
}
