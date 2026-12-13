import { deleteAllData } from "@/core/tasks";
import { handle } from "@/lib/api";

/** DELETE /api/v1/data: delete every task, block and plan of the user. */
export function DELETE() {
  return handle(async ({ db, user }) => {
    await deleteAllData(db, user);
    return new Response(null, { status: 204 });
  });
}
