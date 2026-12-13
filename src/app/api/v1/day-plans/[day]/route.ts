import { setDayPlan } from "@/core/tasks";
import { dayPlanInput } from "@/core/validation";
import { assertDay, handle, parseBody } from "@/lib/api";

/** PUT /api/v1/day-plans/:day { rank }: manual order of the day's priority bucket. */
export function PUT(req: Request, ctx: RouteContext<"/api/v1/day-plans/[day]">) {
  return handle(async ({ db, user }) => {
    const { day } = await ctx.params;
    assertDay(day);
    const { rank } = await parseBody(req, dayPlanInput);
    await setDayPlan(db, user, day, rank);
    return Response.json({ day, rank });
  });
}
