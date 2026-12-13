import "server-only";
import { getDb } from "@/db";
import { users, type User } from "@/db/schema";

/**
 * TEMPORARY — no authentication yet.
 *
 * Every request acts as one local development user. When Better Auth is
 * added, this function becomes "read the session (cookie or Bearer token)
 * and return that user, or throw 401". Nothing else needs to change: all
 * data access already goes through the user this returns.
 *
 * Because anyone could read and change data without auth, this refuses to
 * run in production unless FOCUSY_ALLOW_NO_AUTH=true is set on purpose
 * (for example, to try a production build on your own machine).
 */
const DEV_EMAIL = "dev@focusy.local";

export class AuthNotConfiguredError extends Error {
  constructor() {
    super("Authentication is not set up yet, so the app is disabled in production.");
  }
}

export async function getCurrentUser(): Promise<User> {
  if (process.env.NODE_ENV === "production" && process.env.FOCUSY_ALLOW_NO_AUTH !== "true") {
    throw new AuthNotConfiguredError();
  }
  const db = await getDb();
  const timezone = process.env.FOCUSY_DEV_TIMEZONE ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC";
  const [user] = await db
    .insert(users)
    .values({ email: DEV_EMAIL, name: "Dev user", timezone })
    .onConflictDoUpdate({ target: users.email, set: { timezone } })
    .returning();
  return user;
}
