import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Focusy data model.
 *
 * - `tasks` is the single record behind every view (Today, Focus, Deadlines, Matrix).
 * - `blocks` are calendar sessions: planned work on a task, fixed commitments
 *   ("shift") and breaks. Focus sessions mark their block done.
 * - `work_logs` is the progress ledger. A task's done minutes are always the sum
 *   of its logs, so retries and resumed sessions can never double-count.
 * - `one_thing` is the user's daily priority, `day_plans` their manual ranking
 *   of the day's priority bucket.
 */

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  // IANA zone used to decide what "today" and "days left" mean for this user.
  timezone: text("timezone").notNull().default("UTC"),
  // Preferences that follow the user across devices (theme, week start, focus defaults…).
  settings: jsonb("settings").$type<UserSettings>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// "open" is the prototype's "todo".
export const taskStatus = pgEnum("task_status", ["open", "done", "archived"]);

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    notes: text("notes"),
    // Calendar date in the user's timezone (no time of day): the last day work may happen.
    dueDate: date("due_date", { mode: "string" }),
    scheduledDate: date("scheduled_date", { mode: "string" }),
    estimateMinutes: integer("estimate_minutes"),
    // Eisenhower answers. null = not answered yet ("Unsorted").
    important: boolean("important"),
    urgent: boolean("urgent"),
    // Scheduling preferences (mode, workdays, start time, session length…). null = never planned.
    plan: jsonb("plan").$type<TaskPlan>(),
    status: taskStatus("status").notNull().default("open"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    // Soft delete, so "Undo" can bring a task back with its history.
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("tasks_user_status_idx").on(t.userId, t.status), index("tasks_user_due_idx").on(t.userId, t.dueDate)],
);

export const blockType = pgEnum("block_type", ["task", "shift", "break"]);
export const blockStatus = pgEnum("block_status", ["planned", "done", "missed"]);
export const blockOrigin = pgEnum("block_origin", ["auto", "manual"]);

export const blocks = pgTable(
  "blocks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    taskId: uuid("task_id").references(() => tasks.id, { onDelete: "cascade" }),
    type: blockType("type").notNull().default("task"),
    // Used for fixed commitments and breaks; task blocks show the task title.
    title: text("title").notNull().default(""),
    startAt: timestamp("start_at", { withTimezone: true }).notNull(),
    endAt: timestamp("end_at", { withTimezone: true }).notNull(),
    origin: blockOrigin("origin").notNull().default("manual"),
    // A locked block is never moved by the planner.
    locked: boolean("locked").notNull().default(false),
    status: blockStatus("status").notNull().default("planned"),
    workedMinutes: integer("worked_minutes"),
    // Created on the fly by "focus now" rather than planned ahead.
    adhoc: boolean("adhoc").notNull().default(false),
    // Original time when the planner moved it to make room for higher-priority work.
    movedFrom: jsonb("moved_from").$type<{ startAt: string; endAt: string }>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("blocks_user_start_idx").on(t.userId, t.startAt), index("blocks_task_idx").on(t.taskId)],
);

export const workLogSource = pgEnum("work_log_source", ["timer", "manual"]);

export const workLogs = pgTable(
  "work_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    taskId: uuid("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    blockId: uuid("block_id").references(() => blocks.id, { onDelete: "set null" }),
    // May be negative for a manual correction ("work done so far" lowered).
    minutes: integer("minutes").notNull(),
    source: workLogSource("source").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    note: text("note"),
    // Set by the client so a retried request (bad network, app restart)
    // can never record the same session twice.
    clientId: text("client_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("work_logs_task_idx").on(t.taskId),
    uniqueIndex("work_logs_user_client_id_uq").on(t.userId, t.clientId),
  ],
);

/** The One Thing: at most one priority task per user per calendar day. */
export const oneThing = pgTable(
  "one_thing",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    purpose: text("purpose").notNull().default(""),
    // Optional protected focus window, "HH:MM".
    startTime: text("start_time").notNull().default(""),
    endTime: text("end_time").notNull().default(""),
    status: text("status").$type<"ns" | "ip" | "dn">().notNull().default("ns"),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);

/** Manual ordering of a day's priority bucket (Focus → Day). */
export const dayPlans = pgTable(
  "day_plans",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    rank: jsonb("rank").$type<string[]>().notNull().default([]),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);

export type ScheduleMode = "backlog" | "flex" | "regular";

/** Scheduling preferences. Empty values mean "no preference", never a stored default. */
export type TaskPlan = {
  sched: ScheduleMode;
  /** First day a session may be placed (YYYY-MM-DD). */
  from?: string;
  /** Allowed weekdays, 0 = Sunday. Empty = any day. */
  days?: number[];
  /** Preferred start "HH:MM". Empty = any suitable free time. */
  start?: string;
  /** Session length in minutes. 0 = default (30, or 15 for flex). */
  sessionMin?: number;
  perDay?: number;
  /** Latest finish "HH:MM". Empty = 11:00 PM. */
  until?: string;
  /** Never overlap another block: leave a day empty instead. */
  skipOv?: boolean;
  /** Set when sessions were missed or logged and the plan should be reviewed. */
  stale?: boolean;
};

export type UserSettings = {
  theme?: "auto" | "light" | "dark";
  weekStart?: 0 | 1;
  /** Last focus sub-view. */
  focusView?: "one" | "day" | "week";
  /** Break between climb sessions, minutes (0–30). */
  climbBreak?: number;
  movement?: { on?: boolean; every?: number; breakSec?: number };
  sound?: { mute?: boolean; vol?: number };
  journey?: { anim?: boolean };
  onboarded?: boolean;
};

export type User = typeof users.$inferSelect;
export type Task = typeof tasks.$inferSelect;
export type Block = typeof blocks.$inferSelect;
export type WorkLog = typeof workLogs.$inferSelect;
