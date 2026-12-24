import fs from "node:fs/promises";
import { keepPage, pageFile, useCache } from "./cache.ts";
import { BotChallengeError, getErrorMessage, NotFoundError } from "./errors.ts";
import { sleep } from "./sleep.ts";

/** Loads a page, trying again after 1 and 2 seconds. */
export async function fetchHtml(url: string, attempts = 3): Promise<string> {
  const file = pageFile("catalogue", encodeURIComponent(url.replace(/^https?:\/\//, "")));
  if (useCache) {
    return fs.readFile(file, "utf8").catch(() => {
      throw new Error(`--use-cache, but ${url} was not kept in ${file}`);
    });
  }

  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url);
      if (response.status === 404) throw new NotFoundError(url);
      if (response.headers.has("x-amzn-waf-action")) throw new BotChallengeError(url);
      if (!response.ok) throw new Error(`Status ${response.status}`);
      const html = await response.text();
      // A success without content is a page that asks whether you are a robot.
      if (response.status === 202 || html.trim() === "") throw new BotChallengeError(url);
      await keepPage(file, html);
      return html;
    } catch (error) {
      // Asking again does not help here.
      if (error instanceof NotFoundError || error instanceof BotChallengeError) throw error;
      if (attempt === attempts) {
        throw new Error(`Failed to fetch ${url}: ${getErrorMessage(error)}`, { cause: error });
      }
      await sleep(1000 * attempt);
    }
  }
}
