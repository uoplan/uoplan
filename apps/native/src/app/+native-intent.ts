/** Links to the site, opened by the app: the school they name, and what the app has. */

import { schoolOf } from "@uoplan/data/school";
import { restart, school } from "../state/planner";
import { openSite } from "../state/links";

const IN_THE_APP = [
  /^\/(schedule|explore|degree|important-dates-and-deadlines)?$/,
  /^\/explore\/(course|professor)\/[^/]+$/,
];

export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    const url = new URL(path, "https://uoplan.party");
    // In "uoplan://schedule" the page is where a site's name would be.
    const isOwn = url.protocol === "uoplan:" && url.host && url.host !== "uoplan.party";
    const address = isOwn ? `/${url.host}${url.pathname}` : url.pathname;
    const linked = schoolOf(address);
    const page = address.slice(linked.base.length).replace(/\/+$/, "") || "/";
    const isSchools = linked.base !== "" || /^\/(schedule|explore|degree)/.test(page);
    if (isSchools && linked.id !== school.id) restart(linked.id);
    if (IN_THE_APP.some((pattern) => pattern.test(page))) return page + url.search;
    // Course feedback and the like have moved to the page itself.
    const [, parent] = /^(\/explore\/(?:course|professor)\/[^/]+)\//.exec(page) ?? [];
    if (parent) return parent;
    openSite(page + url.search);
  } catch {
    // Not an address. The timetable is the best guess.
  }
  return "/";
}
