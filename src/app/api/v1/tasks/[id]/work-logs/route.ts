import { addWorkLog, getTask } from "@/core/tasks";
import { addWorkLogInput } from "@/core/validation";
import { assertUuid, handle, parseBody } from "@/lib/api";

/** POST /api/v1/tasks/:id/work-logs: idempotent when `clientId` is sent. */
export function POST(req: Request, ctx: RouteContext<"/api/v1/tasks/[id]/work-logs">) {
  return handle(async ({ db, user }) => {
    const { id } = await ctx.params;
    assertUuid(id);
    const log = await addWorkLog(db, user, id, await parseBody(req, addWorkLogInput));
    return Response.json({ ...log, task: await getTask(db, user, id) }, { status: 201 });
  });
}
