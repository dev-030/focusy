import { z } from "zod";

/** Request schemas for /api/v1. Shared by the API routes and documented by them. */

const day = z.iso.date();
const hm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM.");
const instant = z.iso.datetime({ offset: true });

export const taskPlanInput = z.object({
  sched: z.enum(["backlog", "flex", "regular"]),
  from: day.or(z.literal("")).optional(),
  days: z.array(z.number().int().min(0).max(6)).max(7).optional(),
  start: hm.or(z.literal("")).optional(),
  sessionMin: z.number().int().min(0).max(480).optional(),
  perDay: z.number().int().min(1).max(3).optional(),
  until: hm.or(z.literal("")).optional(),
  skipOv: z.boolean().optional(),
  stale: z.boolean().optional(),
});

const taskFields = {
  title: z.string().trim().min(1, "Give the task a name.").max(200),
  notes: z.string().max(5000),
  dueDate: day.nullable(),
  scheduledDate: day.nullable(),
  estMin: z.number().int().min(0).max(100_000),
  important: z.boolean().nullable(),
  urgent: z.boolean().nullable(),
  plan: taskPlanInput.nullable(),
};

export const createTaskInput = z
  .object({
    ...taskFields,
    /** Work already done before the task was added (recorded as a manual log). */
    doneMin: z.number().int().min(0).max(100_000),
  })
  .partial()
  .required({ title: true });

export const updateTaskInput = z
  .object({
    ...taskFields,
    /** Sets total logged work; the difference is recorded as a manual correction. */
    doneMin: z.number().int().min(0).max(100_000),
    status: z.enum(["open", "done", "archived"]),
  })
  .partial();

const blockFields = {
  taskId: z.uuid().nullable(),
  type: z.enum(["task", "shift", "break"]),
  title: z.string().max(200),
  startAt: instant,
  endAt: instant,
  origin: z.enum(["auto", "manual"]),
  locked: z.boolean(),
  status: z.enum(["planned", "done", "missed"]),
};

const blockCreate = z
  .object(blockFields)
  .partial()
  .required({ startAt: true, endAt: true })
  .refine((b) => Date.parse(b.endAt) > Date.parse(b.startAt), "A block must end after it starts.");

const blockUpdate = z
  .object({ id: z.uuid(), ...blockFields, movedFrom: z.object({ startAt: instant, endAt: instant }).nullable() })
  .partial()
  .required({ id: true });

/** Several block changes applied in one transaction (plan approval, drag and drop, undo). */
export const blockBatchInput = z.object({
  create: z.array(blockCreate).max(500).default([]),
  update: z.array(blockUpdate).max(500).default([]),
  delete: z.array(z.uuid()).max(500).default([]),
});

export const addWorkLogInput = z
  .object({
    minutes: z.number().int().min(1).max(24 * 60),
    source: z.enum(["timer", "manual"]),
    blockId: z.uuid().optional(),
    startedAt: instant.optional(),
    endedAt: instant.optional(),
    note: z.string().max(1000).optional(),
    clientId: z.string().min(8).max(100).optional(),
  })
  .refine((v) => !v.startedAt || !v.endedAt || Date.parse(v.endedAt) >= Date.parse(v.startedAt), {
    message: "endedAt must be after startedAt.",
    path: ["endedAt"],
  });

export const oneThingInput = z.object({
  taskId: z.uuid(),
  purpose: z.string().max(1000).default(""),
  start: hm.or(z.literal("")).default(""),
  end: hm.or(z.literal("")).default(""),
  status: z.enum(["ns", "ip", "dn"]).default("ns"),
});

export const dayPlanInput = z.object({ rank: z.array(z.uuid()).max(500) });

export const settingsInput = z
  .object({
    theme: z.enum(["auto", "light", "dark"]),
    weekStart: z.union([z.literal(0), z.literal(1)]),
    focusView: z.enum(["one", "day", "week"]),
    climbBreak: z.number().int().min(0).max(30),
    movement: z.object({
      on: z.boolean().optional(),
      every: z.number().int().min(10).max(120).optional(),
      breakSec: z.number().int().min(15).max(600).optional(),
    }),
    sound: z.object({ mute: z.boolean().optional(), vol: z.number().int().min(0).max(100).optional() }),
    journey: z.object({ anim: z.boolean().optional() }),
    onboarded: z.boolean(),
  })
  .partial();

/** A backup file, as produced by GET /api/v1/backup. */
export const backupInput = z.object({
  version: z.literal(1),
  settings: settingsInput.optional(),
  tasks: z.array(
    z.object({
      id: z.uuid(),
      title: z.string().min(1).max(200),
      notes: z.string().max(5000).default(""),
      status: z.enum(["open", "done", "archived"]),
      important: z.boolean().nullable(),
      urgent: z.boolean().nullable(),
      dueDate: day.nullable(),
      scheduledDate: day.nullable().default(null),
      estMin: z.number().int().min(0),
      doneMin: z.number().int().min(0),
      plan: taskPlanInput.nullable(),
      completedAt: instant.nullable(),
      createdAt: instant,
    }),
  ),
  blocks: z.array(
    z.object({
      id: z.uuid(),
      taskId: z.uuid().nullable(),
      type: z.enum(["task", "shift", "break"]),
      title: z.string().max(200),
      startAt: instant,
      endAt: instant,
      origin: z.enum(["auto", "manual"]),
      locked: z.boolean(),
      status: z.enum(["planned", "done", "missed"]),
      workedMin: z.number().int().nullable(),
      adhoc: z.boolean(),
    }),
  ),
  prio: z.record(z.string(), oneThingInput.extend({ day })),
  dplan: z.record(z.string(), z.array(z.uuid())).default({}),
});

export type CreateTaskInput = z.infer<typeof createTaskInput>;
export type UpdateTaskInput = z.infer<typeof updateTaskInput>;
export type BlockBatchInput = z.infer<typeof blockBatchInput>;
export type AddWorkLogInput = z.infer<typeof addWorkLogInput>;
export type OneThingInput = z.infer<typeof oneThingInput>;
export type SettingsInput = z.infer<typeof settingsInput>;
export type BackupInput = z.infer<typeof backupInput>;
