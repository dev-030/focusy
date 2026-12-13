import { restoreTask } from "@/core/tasks";
import { assertUuid, handle } from "@/lib/api";

export function POST(_req: Request, ctx: RouteContext<"/api/v1/tasks/[id]/restore">) {
  return handle(async ({ db, user }) => {
    const { id } = await ctx.params;
    assertUuid(id);
    return Response.json({ task: await restoreTask(db, user, id) });
  });
}
