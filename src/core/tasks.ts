import { and, desc, eq, inArray, isNotNull, isNull, lt, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { blocks, dayPlans, oneThing, tasks, users, workLogs, type Block, type Task, type User } from "@/db/schema";
import type { AppState, BlockDTO, OneThingDTO, TaskDTO } from "@/core/model";
import type {
  AddWorkLogInput,
  BackupInput,
  BlockBatchInput,
  CreateTaskInput,
  OneThingInput,
  SettingsInput,
  UpdateTaskInput,
} from "@/core/validation";

/**
 * Focusy use cases. Every function takes the acting user and only reads or
 * writes that user's rows; the API routes and pages are thin wrappers.
 */

export class NotFoundError extends Error {
  constructor(what = "Task") {
    super(`${what} not found.`);
  }
}

/** Calendar day "YYYY-MM-DD" in an IANA timezone. */
export function dayIn(timeZone: string, at = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}

const loggedSum = sql<number>`coalesce(sum(${workLogs.minutes}), 0)::int`;

function taskDTO(t: Task, logged: number): TaskDTO {
  return {
    id: t.id,
    title: t.title,
    notes: t.notes ?? "",
    status: t.status,
    important: t.important,
    urgent: t.urgent,
    dueDate: t.dueDate,
    scheduledDate: t.scheduledDate,
    estMin: t.estimateMinutes ?? 0,
    doneMin: Math.max(0, logged),
    plan: t.plan ?? null,
    completedAt: t.completedAt?.toISOString() ?? null,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  };
}

export function blockDTO(b: Block): BlockDTO {
  return {
    id: b.id,
    taskId: b.taskId,
    type: b.type,
    title: b.title,
    startAt: b.startAt.toISOString(),
    endAt: b.endAt.toISOString(),
    origin: b.origin,
    locked: b.locked,
    status: b.status,
    workedMin: b.workedMinutes,
    adhoc: b.adhoc,
    movedFrom: b.movedFrom ?? null,
  };
}

async function loadTasks(db: Db, user: User, id?: string) {
  const rows = await db
    .select({ task: tasks, logged: loggedSum })
    .from(tasks)
    .leftJoin(workLogs, eq(workLogs.taskId, tasks.id))
    .where(and(eq(tasks.userId, user.id), isNull(tasks.deletedAt), id ? eq(tasks.id, id) : undefined))
    .groupBy(tasks.id)
    .orderBy(tasks.createdAt);
  return rows.map((r) => taskDTO(r.task, Number(r.logged)));
}

export async function getTask(db: Db, user: User, id: string) {
  const [t] = await loadTasks(db, user, id);
  if (!t) throw new NotFoundError();
  return t;
}

export const listTasks = (db: Db, user: User) => loadTasks(db, user);

/**
 * Planned sessions whose time has passed without being logged become "missed",
 * and their task's plan is flagged for review (the prototype's sweepMissed).
 */
async function sweepMissed(db: Db, user: User) {
  const missed = await db
    .update(blocks)
    .set({ status: "missed", updatedAt: new Date() })
    .where(
      and(
        eq(blocks.userId, user.id),
        eq(blocks.status, "planned"),
        eq(blocks.type, "task"),
        isNotNull(blocks.taskId),
        lt(blocks.endAt, new Date()),
      ),
    )
    .returning({ taskId: blocks.taskId });
  const ids = [...new Set(missed.map((m) => m.taskId!))];
  if (ids.length)
    await db
      .update(tasks)
      .set({ plan: sql`jsonb_set(${tasks.plan}, '{stale}', 'true')` })
      .where(and(eq(tasks.userId, user.id), inArray(tasks.id, ids), isNotNull(tasks.plan), sql`${tasks.estimateMinutes} > 0`));
}

/** Everything the dashboard needs, in one call. */
export async function getState(db: Db, user: User): Promise<AppState> {
  await sweepMissed(db, user);
  const [taskList, blockRows, prioRows, planRows, logRows] = await Promise.all([
    loadTasks(db, user),
    db.select().from(blocks).where(eq(blocks.userId, user.id)).orderBy(blocks.startAt),
    db.select().from(oneThing).where(eq(oneThing.userId, user.id)),
    db.select().from(dayPlans).where(eq(dayPlans.userId, user.id)),
    db
      .select({ at: sql<Date>`coalesce(${workLogs.endedAt}, ${workLogs.createdAt})`, min: workLogs.minutes, taskId: workLogs.taskId })
      .from(workLogs)
      .where(and(eq(workLogs.userId, user.id), eq(workLogs.source, "timer")))
      .orderBy(desc(workLogs.createdAt))
      .limit(2000),
  ]);
  const live = new Set(taskList.map((t) => t.id));
  const prio: Record<string, OneThingDTO> = {};
  for (const p of prioRows) if (live.has(p.taskId)) prio[p.day] = oneThingDTO(p);
  const dplan: Record<string, string[]> = {};
  for (const d of planRows) dplan[d.day] = d.rank;
  const focusDays = [...new Set(logRows.map((r) => dayIn(user.timezone, new Date(r.at))))];
  return {
    timezone: user.timezone,
    settings: user.settings ?? {},
    tasks: taskList,
    blocks: blockRows.filter((b) => !b.taskId || live.has(b.taskId)).map(blockDTO),
    prio,
    dplan,
    focusDays,
    sessions: logRows.filter((r) => live.has(r.taskId)).map((r) => ({ at: new Date(r.at).toISOString(), min: r.min, taskId: r.taskId })),
  };
}

function oneThingDTO(p: typeof oneThing.$inferSelect): OneThingDTO {
  return { day: p.day, taskId: p.taskId, purpose: p.purpose, start: p.startTime, end: p.endTime, status: p.status };
}

/* ---------- Tasks ---------- */

export async function createTask(db: Db, user: User, input: CreateTaskInput) {
  const [task] = await db
    .insert(tasks)
    .values({
      userId: user.id,
      title: input.title,
      notes: input.notes || null,
      dueDate: input.dueDate ?? null,
      scheduledDate: input.scheduledDate ?? null,
      estimateMinutes: input.estMin || null,
      important: input.important ?? null,
      urgent: input.urgent ?? null,
      plan: input.plan ?? null,
    })
    .returning();
  if (input.doneMin) await db.insert(workLogs).values({ userId: user.id, taskId: task.id, minutes: input.doneMin, source: "manual", note: "Work done before adding the task" });
  return getTask(db, user, task.id);
}

export async function updateTask(db: Db, user: User, id: string, input: UpdateTaskInput) {
  const current = await getTask(db, user, id);
  const changes: Partial<typeof tasks.$inferInsert> = { updatedAt: new Date() };
  if (input.title !== undefined) changes.title = input.title;
  if (input.notes !== undefined) changes.notes = input.notes || null;
  if (input.dueDate !== undefined) changes.dueDate = input.dueDate;
  if (input.scheduledDate !== undefined) changes.scheduledDate = input.scheduledDate;
  if (input.estMin !== undefined) changes.estimateMinutes = input.estMin || null;
  if (input.important !== undefined) changes.important = input.important;
  if (input.urgent !== undefined) changes.urgent = input.urgent;
  if (input.plan !== undefined) changes.plan = input.plan;
  if (input.status !== undefined && input.status !== current.status) {
    changes.status = input.status;
    changes.completedAt = input.status === "done" ? new Date() : null;
  }
  await db.transaction(async (tx) => {
    await tx.update(tasks).set(changes).where(and(eq(tasks.id, id), eq(tasks.userId, user.id)));
    if (input.doneMin !== undefined && input.doneMin !== current.doneMin)
      await tx.insert(workLogs).values({
        userId: user.id,
        taskId: id,
        minutes: input.doneMin - current.doneMin,
        source: "manual",
        note: "Corrected work done so far",
      });
  });
  return getTask(db, user, id);
}

/** Soft delete: the task disappears everywhere but can be restored with its history. */
export async function deleteTask(db: Db, user: User, id: string) {
  const r = await db
    .update(tasks)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(tasks.id, id), eq(tasks.userId, user.id), isNull(tasks.deletedAt)))
    .returning({ id: tasks.id });
  if (!r.length) throw new NotFoundError();
}

export async function restoreTask(db: Db, user: User, id: string) {
  const r = await db
    .update(tasks)
    .set({ deletedAt: null, updatedAt: new Date() })
    .where(and(eq(tasks.id, id), eq(tasks.userId, user.id)))
    .returning({ id: tasks.id });
  if (!r.length) throw new NotFoundError();
  return getTask(db, user, id);
}

/* ---------- Blocks ---------- */

async function assertOwnTasks(db: Db, user: User, ids: Array<string | null | undefined>) {
  const want = [...new Set(ids.filter((x): x is string => !!x))];
  if (!want.length) return;
  const found = await db
    .select({ id: tasks.id })
    .from(tasks)
    .where(and(eq(tasks.userId, user.id), inArray(tasks.id, want)));
  if (found.length !== want.length) throw new NotFoundError();
}

/** Applies creates, updates and deletes atomically and returns the resulting blocks. */
export async function applyBlocks(db: Db, user: User, input: BlockBatchInput) {
  await assertOwnTasks(db, user, [...input.create.map((b) => b.taskId), ...input.update.map((b) => b.taskId)]);
  return db.transaction(async (tx) => {
    if (input.delete.length)
      await tx.delete(blocks).where(and(eq(blocks.userId, user.id), inArray(blocks.id, input.delete)));
    const out: Block[] = [];
    for (const u of input.update) {
      const { id, startAt, endAt, movedFrom, ...rest } = u;
      const [row] = await tx
        .update(blocks)
        .set({
          ...rest,
          ...(startAt ? { startAt: new Date(startAt) } : {}),
          ...(endAt ? { endAt: new Date(endAt) } : {}),
          ...(movedFrom !== undefined ? { movedFrom } : {}),
          updatedAt: new Date(),
        })
        .where(and(eq(blocks.id, id), eq(blocks.userId, user.id)))
        .returning();
      if (!row) throw new NotFoundError("Block");
      if (row.endAt <= row.startAt) throw new RangeError("A block must end after it starts.");
      out.push(row);
    }
    if (input.create.length) {
      const rows = await tx
        .insert(blocks)
        .values(
          input.create.map((b) => ({
            userId: user.id,
            taskId: b.taskId ?? null,
            type: b.type ?? (b.taskId ? "task" : "shift"),
            title: b.title ?? "",
            startAt: new Date(b.startAt),
            endAt: new Date(b.endAt),
            origin: b.origin ?? "manual",
            locked: b.locked ?? false,
            status: b.status ?? "planned",
          })),
        )
        .returning();
      out.push(...rows);
    }
    return out.map(blockDTO);
  });
}

/* ---------- Work logs ---------- */

/**
 * Records focus-timer or manual work. With a clientId the call is idempotent:
 * a retry returns the same log without adding the minutes again.
 * A timer log marks its block done; one without a block gets an ad-hoc block
 * so the session shows on the calendar.
 */
export async function addWorkLog(db: Db, user: User, taskId: string, input: AddWorkLogInput) {
  await getTask(db, user, taskId);
  return db.transaction(async (tx) => {
    if (input.clientId) {
      const [dup] = await tx
        .select()
        .from(workLogs)
        .where(and(eq(workLogs.userId, user.id), eq(workLogs.clientId, input.clientId)));
      if (dup) return { logId: dup.id, blockId: dup.blockId };
    }
    let blockId = input.blockId ?? null;
    if (blockId) {
      const [b] = await tx
        .update(blocks)
        .set({
          status: "done",
          workedMinutes: sql`coalesce(${blocks.workedMinutes}, 0) + ${input.minutes}`,
          updatedAt: new Date(),
        })
        .where(and(eq(blocks.id, blockId), eq(blocks.userId, user.id), eq(blocks.taskId, taskId)))
        .returning({ id: blocks.id });
      if (!b) throw new NotFoundError("Block");
    } else if (input.source === "timer" && input.startedAt && input.endedAt) {
      const [b] = await tx
        .insert(blocks)
        .values({
          userId: user.id,
          taskId,
          type: "task",
          startAt: new Date(input.startedAt),
          endAt: new Date(Math.max(Date.parse(input.endedAt), Date.parse(input.startedAt) + 60_000)),
          status: "done",
          workedMinutes: input.minutes,
          adhoc: true,
        })
        .returning({ id: blocks.id });
      blockId = b.id;
    }
    const [log] = await tx
      .insert(workLogs)
      .values({
        userId: user.id,
        taskId,
        blockId,
        minutes: input.minutes,
        source: input.source,
        startedAt: input.startedAt ? new Date(input.startedAt) : null,
        endedAt: input.endedAt ? new Date(input.endedAt) : null,
        note: input.note ?? null,
        clientId: input.clientId ?? null,
      })
      .returning({ id: workLogs.id });
    if (input.source === "timer")
      await tx
        .update(tasks)
        .set({ plan: sql`jsonb_set(${tasks.plan}, '{stale}', 'true')`, updatedAt: new Date() })
        .where(and(eq(tasks.id, taskId), isNotNull(tasks.plan)));
    return { logId: log.id, blockId };
  });
}

/** Undo of a logged session: removes the log and reopens (or removes, if ad hoc) its block. */
export async function deleteWorkLog(db: Db, user: User, logId: string) {
  await db.transaction(async (tx) => {
    const [log] = await tx
      .delete(workLogs)
      .where(and(eq(workLogs.id, logId), eq(workLogs.userId, user.id)))
      .returning();
    if (!log) throw new NotFoundError("Work log");
    if (!log.blockId) return;
    const [b] = await tx.select().from(blocks).where(eq(blocks.id, log.blockId));
    if (!b) return;
    if (b.adhoc) await tx.delete(blocks).where(eq(blocks.id, b.id));
    else {
      const left = Math.max(0, (b.workedMinutes ?? 0) - log.minutes);
      await tx
        .update(blocks)
        .set({ workedMinutes: left || null, status: left ? "done" : "planned", updatedAt: new Date() })
        .where(eq(blocks.id, b.id));
    }
  });
}

/* ---------- One Thing, day plans, settings ---------- */

export async function setOneThing(db: Db, user: User, day: string, input: OneThingInput) {
  await getTask(db, user, input.taskId);
  const values = { taskId: input.taskId, purpose: input.purpose, startTime: input.start, endTime: input.end, status: input.status };
  const [row] = await db
    .insert(oneThing)
    .values({ userId: user.id, day, ...values })
    .onConflictDoUpdate({ target: [oneThing.userId, oneThing.day], set: values })
    .returning();
  return oneThingDTO(row);
}

export async function clearOneThing(db: Db, user: User, day: string) {
  await db.delete(oneThing).where(and(eq(oneThing.userId, user.id), eq(oneThing.day, day)));
}

export async function setDayPlan(db: Db, user: User, day: string, rank: string[]) {
  await db
    .insert(dayPlans)
    .values({ userId: user.id, day, rank })
    .onConflictDoUpdate({ target: [dayPlans.userId, dayPlans.day], set: { rank } });
}

export async function updateSettings(db: Db, user: User, input: SettingsInput) {
  const cur = user.settings ?? {};
  const next = {
    ...cur,
    ...input,
    movement: { ...cur.movement, ...input.movement },
    sound: { ...cur.sound, ...input.sound },
    journey: { ...cur.journey, ...input.journey },
  };
  await db.update(users).set({ settings: next }).where(eq(users.id, user.id));
  return next;
}

/* ---------- Backup, restore, delete all ---------- */

export async function exportBackup(db: Db, user: User) {
  const s = await getState(db, user);
  return {
    version: 1 as const,
    exportedAt: new Date().toISOString(),
    settings: s.settings,
    tasks: s.tasks,
    blocks: s.blocks,
    prio: s.prio,
    dplan: s.dplan,
  };
}

export async function deleteAllData(db: Db, user: User) {
  await db.transaction(async (tx) => {
    await tx.delete(tasks).where(eq(tasks.userId, user.id)); // cascades to logs, blocks, One Thing
    await tx.delete(blocks).where(eq(blocks.userId, user.id));
    await tx.delete(dayPlans).where(eq(dayPlans.userId, user.id));
  });
}

/** Replaces all of the user's data with a backup. Returns a backup of what was there before. */
export async function restoreBackup(db: Db, user: User, input: BackupInput) {
  const before = await exportBackup(db, user);
  // Fresh ids, so a backup can be restored into any account without clashing.
  const idMap = new Map<string, string>();
  const nid = (old: string) => {
    let v = idMap.get(old);
    if (!v) idMap.set(old, (v = crypto.randomUUID()));
    return v;
  };
  await db.transaction(async (tx) => {
    await tx.delete(tasks).where(eq(tasks.userId, user.id));
    await tx.delete(blocks).where(eq(blocks.userId, user.id));
    await tx.delete(dayPlans).where(eq(dayPlans.userId, user.id));
    if (input.tasks.length) {
      await tx.insert(tasks).values(
        input.tasks.map((t) => ({
          id: nid(t.id),
          userId: user.id,
          title: t.title,
          notes: t.notes || null,
          status: t.status,
          important: t.important,
          urgent: t.urgent,
          dueDate: t.dueDate,
          scheduledDate: t.scheduledDate,
          estimateMinutes: t.estMin || null,
          plan: t.plan,
          completedAt: t.completedAt ? new Date(t.completedAt) : null,
          createdAt: new Date(t.createdAt),
        })),
      );
      const logs = input.tasks.filter((t) => t.doneMin > 0);
      if (logs.length)
        await tx.insert(workLogs).values(
          logs.map((t) => ({ userId: user.id, taskId: nid(t.id), minutes: t.doneMin, source: "manual" as const, note: "Restored from backup" })),
        );
    }
    const ids = new Set(input.tasks.map((t) => t.id));
    const bl = input.blocks.filter((b) => !b.taskId || ids.has(b.taskId));
    if (bl.length)
      await tx.insert(blocks).values(
        bl.map((b) => ({
          id: nid(b.id),
          userId: user.id,
          taskId: b.taskId ? nid(b.taskId) : null,
          type: b.type,
          title: b.title,
          startAt: new Date(b.startAt),
          endAt: new Date(b.endAt),
          origin: b.origin,
          locked: b.locked,
          status: b.status,
          workedMinutes: b.workedMin,
          adhoc: b.adhoc,
        })),
      );
    const pr = Object.values(input.prio).filter((p) => ids.has(p.taskId));
    if (pr.length)
      await tx.insert(oneThing).values(
        pr.map((p) => ({ userId: user.id, day: p.day, taskId: nid(p.taskId), purpose: p.purpose, startTime: p.start, endTime: p.end, status: p.status })),
      );
    const dp = Object.entries(input.dplan);
    if (dp.length) await tx.insert(dayPlans).values(dp.map(([day, rank]) => ({ userId: user.id, day, rank: rank.filter((r) => ids.has(r)).map(nid) })));
    if (input.settings) await tx.update(users).set({ settings: { ...user.settings, ...input.settings } as never }).where(eq(users.id, user.id));
  });
  return before;
}
