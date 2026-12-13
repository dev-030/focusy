import type { TaskPlan, UserSettings } from "@/db/schema";

/**
 * Wire types shared by /api/v1, the web dashboard and (later) the Flutter app.
 * Dates are "YYYY-MM-DD" calendar days; instants are ISO 8601 strings.
 */

export type { ScheduleMode, TaskPlan, UserSettings } from "@/db/schema";

export type TaskDTO = {
  id: string;
  title: string;
  notes: string;
  status: "open" | "done" | "archived";
  important: boolean | null;
  urgent: boolean | null;
  dueDate: string | null;
  scheduledDate: string | null;
  /** Estimated work in minutes (0 = no estimate). */
  estMin: number;
  /** Logged work in minutes: the sum of the task's work logs. */
  doneMin: number;
  plan: TaskPlan | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type BlockDTO = {
  id: string;
  taskId: string | null;
  type: "task" | "shift" | "break";
  title: string;
  startAt: string;
  endAt: string;
  origin: "auto" | "manual";
  locked: boolean;
  status: "planned" | "done" | "missed";
  workedMin: number | null;
  adhoc: boolean;
  movedFrom: { startAt: string; endAt: string } | null;
};

export type OneThingDTO = {
  day: string;
  taskId: string;
  purpose: string;
  start: string;
  end: string;
  status: "ns" | "ip" | "dn";
};

export type AppState = {
  timezone: string;
  settings: UserSettings;
  tasks: TaskDTO[];
  blocks: BlockDTO[];
  /** One Thing per day, keyed by day. */
  prio: Record<string, OneThingDTO>;
  /** Manual bucket ranking per day. */
  dplan: Record<string, string[]>;
  /** Days (in the user's timezone) with at least one focus session, newest first. */
  focusDays: string[];
  /** Recent timer sessions, newest first (for Insights). */
  sessions: Array<{ at: string; min: number; taskId: string }>;
};
