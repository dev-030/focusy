import { clearOneThing, setOneThing } from "@/core/tasks";
import { oneThingInput } from "@/core/validation";
import { assertDay, handle, parseBody } from "@/lib/api";

/** PUT /api/v1/one-thing/:day */
export function PUT(req: Request, ctx: RouteContext<"/api/v1/one-thing/[day]">) {
  return handle(async ({ db, user }) => {
    const { day } = await ctx.params;
    assertDay(day);
    return Response.json({ oneThing: await setOneThing(db, user, day, await parseBody(req, oneThingInput)) });
  });
}

export function DELETE(_req: Request, ctx: RouteContext<"/api/v1/one-thing/[day]">) {
  return handle(async ({ db, user }) => {
    const { day } = await ctx.params;
    assertDay(day);
    await clearOneThing(db, user, day);
    return new Response(null, { status: 204 });
  });
}
