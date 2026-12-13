import { updateSettings } from "@/core/tasks";
import { settingsInput } from "@/core/validation";
import { handle, parseBody } from "@/lib/api";

export function GET() {
  return handle(async ({ user }) => Response.json({ settings: user.settings ?? {}, timezone: user.timezone }));
}

export function PATCH(req: Request) {
  return handle(async ({ db, user }) => Response.json({ settings: await updateSettings(db, user, await parseBody(req, settingsInput)) }));
}
