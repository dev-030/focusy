import { deleteWorkLog } from "@/core/tasks";
import { assertUuid, handle } from "@/lib/api";

/** DELETE /api/v1/work-logs/:id: undo a logged session. */
export function DELETE(_req: Request, ctx: RouteContext<"/api/v1/work-logs/[id]">) {
  return handle(async ({ db, user }) => {
    const { id } = await ctx.params;
    assertUuid(id);
    await deleteWorkLog(db, user, id);
    return new Response(null, { status: 204 });
  });
}
