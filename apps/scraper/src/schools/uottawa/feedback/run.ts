import type { Options } from "../../../shared/options.ts";
import { loginInteractive, sessionIsValid } from "./auth.ts";
import { runFetch } from "./fetch.ts";
import { deleteSession, loadSession } from "./keychain.ts";
import { runParse } from "./parse.ts";

async function whoami(): Promise<void> {
  const session = await loadSession();
  if (!session) throw new Error("Nobody is signed in. Run `pnpm scrape feedback login`.");
  const age = Math.round((Date.now() - session.savedAt) / 60_000);
  if (!(await sessionIsValid(session))) {
    throw new Error(`The session of ${age} minutes ago has ended. Sign in again.`);
  }
  console.log(`Signed in ${age} minutes ago.`);
}

const ACTIONS: Record<string, (options: Options) => Promise<void>> = {
  login: async () => {
    await loginInteractive();
    await whoami();
  },
  whoami,
  logout: deleteSession,
  /** Downloads the pages. */
  fetch: runFetch,
  /** Turns the downloaded pages into data files. */
  parse: runParse,
};

/** Without an action it downloads and parses. */
export async function runFeedback(options: Options): Promise<void> {
  const actions = options.action ? [options.action] : ["fetch", "parse"];
  for (const action of actions) {
    if (!Object.hasOwn(ACTIONS, action)) {
      throw new Error(`feedback can do: ${Object.keys(ACTIONS).join(", ")}.`);
    }
    await ACTIONS[action](options);
  }
}
