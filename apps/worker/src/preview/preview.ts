/** `/api/preview/<share code>.png`: the picture of a shared timetable. */

import { SchoolData } from "@uoplan/data";
import { INDEX_FILES } from "@uoplan/data/generated";
import type { IndexFile } from "@uoplan/data/schema";
import { decodeShare } from "@uoplan/exchange/share";
import { loadSnapshots } from "@uoplan/planner";
import type { Env } from "../env.js";
import { drawPreview } from "./picture.js";
import { languageOf } from "./text.js";

export const PREVIEWS = "/api/preview/";

/** Null for a code that cannot be read, or a term that is over. */
async function draw(request: Request, env: Env): Promise<string | null> {
  const url = new URL(request.url);
  const shared = decodeShare(url.pathname.slice(PREVIEWS.length).replace(/\.png$/, ""));
  const file = shared && INDEX_FILES[shared.school];
  if (!file) return null;
  const read = async (path: string): Promise<unknown> => {
    const response = await env.ASSETS.fetch(new URL(`/data/${path}`, url));
    if (!response.ok) throw new Error(`${path}: ${response.status}`);
    return response.json();
  };
  const data = new SchoolData((await read(`${shared.school}/${file}`)) as IndexFile, read);
  const term = data.term(shared.term);
  if (!term) return null;
  // Subjects that are not real would ask for files that are not there.
  const codes = Object.keys(shared.timetable).filter((code) => data.course(code));
  if (codes.length === 0) return null;
  const snapshots = await loadSnapshots(data, term.id, codes);
  return drawPreview(shared, term, snapshots, languageOf(url));
}

/** Only there in the worker, not in the tests. */
const cache = typeof caches === "undefined" ? undefined : caches.default;

export async function getPreview(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response> {
  const cached = await cache?.match(request.url);
  if (cached) return cached;
  const svg = await draw(request, env).catch((error: unknown) => {
    // oxlint-disable-next-line no-console -- Worker logs
    console.error("No preview for %s:", request.url, error);
    return null;
  });
  if (!svg) return Response.redirect(new URL("/og-image.png", request.url).href, 302);
  const { renderPng } = await import("./render.js");
  const response = new Response(await renderPng(svg), {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" },
  });
  if (cache) ctx.waitUntil(cache.put(request.url, response.clone()));
  return response;
}
