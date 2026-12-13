import { applyBlocks } from "@/core/tasks";
import { blockBatchInput } from "@/core/validation";
import { handle, parseBody } from "@/lib/api";

/** POST /api/v1/blocks/batch: { create, update, delete } applied in one transaction. */
export function POST(req: Request) {
  return handle(async ({ db, user }) => Response.json({ blocks: await applyBlocks(db, user, await parseBody(req, blockBatchInput)) }));
}
