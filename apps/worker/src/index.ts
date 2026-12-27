import { broadcast } from "./broadcast.js";
import { handleDonationEmail } from "./donationEmail.js";
import { getDonations } from "./donations.js";
import type { Env } from "./env.js";
import { errorResponse } from "./http.js";
import { getPreview, PREVIEWS } from "./preview/preview.js";
import { sharedPage } from "./share.js";
import { subscribe, unsubscribe } from "./subscriptions.js";

type Handler = (request: Request, env: Env, ctx: ExecutionContext) => Promise<Response>;

const ROUTES: Record<string, { methods: string[]; handle: Handler }> = {
  "/api/donations": { methods: ["GET", "HEAD"], handle: getDonations },
  "/api/subscribe": { methods: ["POST"], handle: subscribe },
  "/api/unsubscribe": { methods: ["POST"], handle: unsubscribe },
  "/api/send": { methods: ["POST"], handle: broadcast },
};

/** Pages that say more to a link preview when there is a timetable in the address. */
const SHARED_PAGES = ["/schedule", "/carleton/schedule"];

/** Share links and preview images of the old site that are still posted around. */
const OLD_ADDRESSES = [
  { prefix: "/api/share/", target: "/schedule" },
  { prefix: "/api/og-image/", target: "/og-image.png" },
];

async function handleFetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const { pathname } = new URL(request.url);

  if (SHARED_PAGES.includes(pathname)) return sharedPage(request, env);

  // Cloudflare serves other pages without the worker, except when a client that is not
  // a browser (a crawler, a link preview) asks for a path that is not a file.
  if (!pathname.startsWith("/api/")) return env.ASSETS.fetch(request);

  const old = OLD_ADDRESSES.find(({ prefix }) => pathname.startsWith(prefix));
  if (old) return Response.redirect(new URL(old.target, request.url).href, 301);

  const isPreview = pathname.startsWith(PREVIEWS);
  const route = isPreview
    ? { methods: ["GET", "HEAD"], handle: getPreview }
    : Object.hasOwn(ROUTES, pathname) && ROUTES[pathname];
  if (!route) return errorResponse(404, "Not found");
  if (!route.methods.includes(request.method)) {
    const response = errorResponse(405, "Method not allowed");
    response.headers.set("Allow", route.methods.join(", "));
    return response;
  }

  try {
    return await route.handle(request, env, ctx);
  } catch (error) {
    // oxlint-disable-next-line no-console -- Worker logs
    console.error("%s %s failed:", request.method, pathname, error);
    return errorResponse(500, "Internal error");
  }
}

export default {
  fetch: handleFetch,
  email: handleDonationEmail,
} satisfies ExportedHandler<Env>;
