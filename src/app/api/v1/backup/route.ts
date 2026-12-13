import { exportBackup, restoreBackup } from "@/core/tasks";
import { backupInput } from "@/core/validation";
import { handle, parseBody } from "@/lib/api";

/** GET /api/v1/backup: everything as one JSON document. */
export function GET() {
  return handle(async ({ db, user }) => Response.json(await exportBackup(db, user)));
}

/** POST /api/v1/backup: replace all data with a backup. Responds with the data that was replaced. */
export function POST(req: Request) {
  return handle(async ({ db, user }) => Response.json({ previous: await restoreBackup(db, user, await parseBody(req, backupInput)) }));
}
