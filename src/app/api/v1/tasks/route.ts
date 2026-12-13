import { createTask, listTasks } from "@/core/tasks";
import { createTaskInput } from "@/core/validation";
import { handle, parseBody } from "@/lib/api";

/** GET /api/v1/tasks: every task that isn't deleted, with logged minutes. */
export function GET() {
  return handle(async ({ db, user }) => Response.json({ tasks: await listTasks(db, user) }));
}

/** POST /api/v1/tasks */
export function POST(req: Request) {
  return handle(async ({ db, user }) => {
    const task = await createTask(db, user, await parseBody(req, createTaskInput));
    return Response.json({ task }, { status: 201 });
  });
}
