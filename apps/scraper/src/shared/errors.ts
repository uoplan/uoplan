export function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export class NotFoundError extends Error {
  override name = "NotFoundError";
  constructor(url: string) {
    super(`Not found (404): ${url}`);
  }
}

/** The site wants to know whether we are a robot. This never means "there is no data". */
export class BotChallengeError extends Error {
  override name = "BotChallengeError";
  constructor(url: string) {
    super(`Blocked by bot challenge (WAF): ${url}`);
  }
}
