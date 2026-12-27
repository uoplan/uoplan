/** Every address of the site. Each page's code loads when it is first opened. */

import {
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  redirect,
} from "@tanstack/react-router";
import { Shell } from "./app/Shell.tsx";
import { school } from "./app/data.ts";
import { Failed, NotFound } from "./app/Failed.tsx";
import { Home } from "./pages/home/Home.tsx";

const root = createRootRoute({ component: Shell, notFoundComponent: NotFound });

const text = (value: unknown): string | undefined =>
  typeof value === "string" || typeof value === "number" ? String(value) : undefined;

const timetable = createRoute({
  getParentRoute: () => root,
  path: "/schedule",
  component: lazyRouteComponent(() => import("./pages/timetable/Timetable.tsx"), "Timetable"),
  // `t` is a shared timetable.
  validateSearch: (search): { t?: string } => ({ t: text(search.t) }),
});

const home = createRoute({
  getParentRoute: () => root,
  path: "/",
  component: Home,
  // Shared timetables used to open here.
  beforeLoad: ({ search }) => {
    const shared = text((search as { t?: unknown }).t);
    // oxlint-disable-next-line typescript/only-throw-error -- how the router redirects
    if (shared) throw redirect({ to: "/schedule", search: { t: shared }, replace: true });
  },
});

const courses = createRoute({
  getParentRoute: () => root,
  path: "/explore",
  component: lazyRouteComponent(() => import("./pages/courses/Courses.tsx"), "Courses"),
  validateSearch: (search): { q?: string; subject?: string; level?: string } => ({
    q: text(search.q),
    subject: text(search.subject),
    level: text(search.level),
  }),
});

const course = createRoute({
  getParentRoute: () => root,
  path: "/explore/course/$course",
  component: lazyRouteComponent(() => import("./pages/course/CoursePage.tsx"), "CoursePage"),
});

const compare = createRoute({
  getParentRoute: () => root,
  path: "/explore/compare/$what",
  component: lazyRouteComponent(() => import("./pages/compare/Compare.tsx"), "Compare"),
  validateSearch: (search): { ids?: string } => ({ ids: text(search.ids) }),
});

const professor = createRoute({
  getParentRoute: () => root,
  path: "/explore/professor/$slug",
  component: lazyRouteComponent(() => import("./pages/professor/Professor.tsx"), "Professor"),
});

const subject = createRoute({
  getParentRoute: () => root,
  path: "/explore/discipline/$subject",
  component: lazyRouteComponent(() => import("./pages/subject/Subject.tsx"), "Subject"),
});

const faculty = createRoute({
  getParentRoute: () => root,
  path: "/explore/faculty/$faculty",
  component: lazyRouteComponent(() => import("./pages/subject/Faculty.tsx"), "FacultyPage"),
});

const program = createRoute({
  getParentRoute: () => root,
  path: "/explore/program/$",
  component: lazyRouteComponent(() => import("./pages/program/Program.tsx"), "Program"),
});

const degree = createRoute({
  getParentRoute: () => root,
  path: "/degree",
  component: lazyRouteComponent(() => import("./pages/degree/Degree.tsx"), "Degree"),
});

const trends = createRoute({
  getParentRoute: () => root,
  path: "/trends",
  component: lazyRouteComponent(() => import("./pages/trends/Trends.tsx"), "Trends"),
});

const dates = createRoute({
  getParentRoute: () => root,
  path: "/important-dates-and-deadlines",
  component: lazyRouteComponent(() => import("./pages/dates/Dates.tsx"), "Dates"),
});

const features = createRoute({
  getParentRoute: () => root,
  path: "/features",
  component: lazyRouteComponent(() => import("./pages/about/Features.tsx"), "Features"),
});

const news = createRoute({
  getParentRoute: () => root,
  path: "/changelog",
  component: lazyRouteComponent(() => import("./pages/about/News.tsx"), "News"),
});

const donate = createRoute({
  getParentRoute: () => root,
  path: "/donate",
  component: lazyRouteComponent(() => import("./pages/about/Donate.tsx"), "Donate"),
});

const privacy = createRoute({
  getParentRoute: () => root,
  path: "/privacy",
  component: lazyRouteComponent(() => import("./pages/about/Legal.tsx"), "Privacy"),
});

const terms = createRoute({
  getParentRoute: () => root,
  path: "/terms",
  component: lazyRouteComponent(() => import("./pages/about/Legal.tsx"), "Terms"),
});

/** Addresses of the old site that now live elsewhere. `public/_redirects` has them too. */
const moved = (from: string, to: string) =>
  createRoute({
    getParentRoute: () => root,
    path: from,
    beforeLoad: ({ params }) => {
      // oxlint-disable-next-line typescript/only-throw-error -- how the router redirects
      throw redirect({ to, params, replace: true });
    },
  });

const routeTree = root.addChildren([
  home,
  timetable,
  courses,
  course,
  compare,
  professor,
  subject,
  faculty,
  program,
  degree,
  trends,
  dates,
  features,
  news,
  donate,
  privacy,
  terms,
  // A splat also matches the address before it, so these name what came after.
  moved("/schedule/step/$", "/schedule"),
  moved("/schedule/calendar/$", "/schedule"),
  moved("/schedule/graph", "/degree"),
  moved("/graph", "/degree"),
  moved("/personalize", "/degree"),
  moved("/explore/course/$course/feedback", "/explore/course/$course"),
  moved("/explore/course/$course/schedule", "/explore/course/$course"),
  moved("/explore/professor/$slug/feedback", "/explore/professor/$slug"),
  moved("/trends/courses", "/trends"),
  moved("/trends/leaderboard", "/trends"),
  moved("/trends/disciplines", "/trends"),
  moved("/trends/feedback", "/trends"),
  moved("/professor-graph", "/explore"),
  moved("/compare", "/features"),
  moved("/vs/$", "/features"),
]);

export const router = createRouter({
  routeTree,
  basepath: school.base || "/",
  defaultPreload: "intent",
  defaultErrorComponent: Failed,
  scrollRestoration: true,
  // Typing in a search changes the address too, but not the page.
  defaultViewTransition: {
    types: ({ fromLocation, pathChanged }) => (fromLocation && pathChanged ? ["page"] : false),
  },
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
