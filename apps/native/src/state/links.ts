/** Going to a course or professor, and to what only the website has. */

import { slugify } from "@uoplan/data/words";
import { router } from "expo-router";
import { openBrowserAsync } from "expo-web-browser";
import { Linking } from "react-native";
import { school } from "./planner";

export const SITE = "https://uoplan.party";

export const openCourse = (code: string): void => router.push(`/explore/course/${slugify(code)}`);
export const openProfessor = (slug: string): void => router.push(`/explore/professor/${slug}`);

export const openAddress = (address: string): void =>
  void openBrowserAsync(address).catch(() => {});

/**
 * `/trends`, of the chosen school. In a browser inside the app: a plain link
 * could come back here, as the app also answers to the site's links.
 */
export const openSite = (path: string): void => openAddress(SITE + school.base + path);

export const writeToUs = (): void =>
  void Linking.openURL("mailto:admin@uoplan.party?subject=uoplan").catch(() => {});
