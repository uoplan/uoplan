export function errorResponse(status: number, error: string): Response {
  return Response.json({ error }, { status });
}

/** The request's JSON object, or `{}` for anything else, so callers only validate fields. */
export async function readJsonObject(request: Request): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await request.json();
    return typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value !== "";
}
