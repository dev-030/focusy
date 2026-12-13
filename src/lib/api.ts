import "server-only";
import type { z } from "zod";
import { getDb, type Db } from "@/db";
import type { User } from "@/db/schema";
import { NotFoundError } from "@/core/tasks";
import { AuthNotConfiguredError, getCurrentUser } from "@/lib/current-user";

/**
 * Shared plumbing for /api/v1 route handlers: resolve the user, parse JSON
 * with Zod, and turn errors into consistent JSON responses:
 *   { "error": { "code": "...", "message": "...", "issues"?: [...] } }
 */

class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public issues?: unknown,
  ) {
    super(message);
  }
}

export async function parseBody<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new ApiError(400, "invalid_json", "Request body must be valid JSON.");
  }
  const result = schema.safeParse(json);
  if (!result.success) {
    throw new ApiError(422, "validation_failed", "Some fields are invalid.", result.error.issues);
  }
  return result.data;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function assertUuid(id: string) {
  if (!UUID.test(id)) throw new NotFoundError();
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function assertDay(day: string) {
  if (!DAY.test(day) || Number.isNaN(Date.parse(day))) throw new ApiError(400, "invalid_day", "Use a YYYY-MM-DD date.");
}

export async function handle(fn: (ctx: { db: Db; user: User }) => Promise<Response>): Promise<Response> {
  try {
    const user = await getCurrentUser();
    const db = await getDb();
    return await fn({ db, user });
  } catch (err) {
    if (err instanceof ApiError) {
      return Response.json(
        { error: { code: err.code, message: err.message, issues: err.issues } },
        { status: err.status },
      );
    }
    if (err instanceof NotFoundError) {
      return Response.json({ error: { code: "not_found", message: err.message } }, { status: 404 });
    }
    if (err instanceof RangeError) {
      return Response.json({ error: { code: "validation_failed", message: err.message } }, { status: 422 });
    }
    if (err instanceof AuthNotConfiguredError) {
      return Response.json({ error: { code: "auth_not_configured", message: err.message } }, { status: 503 });
    }
    console.error(err);
    return Response.json({ error: { code: "internal", message: "Something went wrong." } }, { status: 500 });
  }
}
