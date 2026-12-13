import { deleteTask, getTask, updateTask } from "@/core/tasks";
import { updateTaskInput } from "@/core/validation";
import { assertUuid, handle, parseBody } from "@/lib/api";

export function GET(_req: Request, ctx: RouteContext<"/api/v1/tasks/[id]">) {
  return handle(async ({ db, user }) => {
    const { id } = await ctx.params;
    assertUuid(id);
    return Response.json({ task: await getTask(db, user, id) });
  });
}

export function PATCH(req: Request, ctx: RouteContext<"/api/v1/tasks/[id]">) {
  return handle(async ({ db, user }) => {
    const { id } = await ctx.params;
    assertUuid(id);
    return Response.json({ task: await updateTask(db, user, id, await parseBody(req, updateTaskInput)) });
  });
}

/** Soft delete; POST /restore brings it back. */
export function DELETE(_req: Request, ctx: RouteContext<"/api/v1/tasks/[id]">) {
  return handle(async ({ db, user }) => {
    const { id } = await ctx.params;
    assertUuid(id);
    await deleteTask(db, user, id);
    return new Response(null, { status: 204 });
  });
}
