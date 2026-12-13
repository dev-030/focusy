import { getState } from "@/core/tasks";
import { handle } from "@/lib/api";

/** GET /api/v1/state: tasks, blocks, One Things, day plans and settings in one call. */
export function GET() {
  return handle(async ({ db, user }) => Response.json(await getState(db, user)));
}
