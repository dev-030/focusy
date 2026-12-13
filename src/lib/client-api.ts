"use client";

import type { AppState, BlockDTO, OneThingDTO, TaskDTO, TaskPlan, UserSettings } from "@/core/model";

/** Browser-side calls to /api/v1, the same API the Flutter app uses. */

export class ApiRequestError extends Error {}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/v1${path}`, {
    ...init,
    headers: { "content-type": "application/json", ...init?.headers },
    cache: "no-store",
  });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const issue = body?.error?.issues?.[0]?.message;
    throw new ApiRequestError(issue ?? body?.error?.message ?? `Request failed (${res.status}).`);
  }
  return body as T;
}

const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });

export type TaskInput = Partial<{
  title: string;
  notes: string;
  dueDate: string | null;
  scheduledDate: string | null;
  estMin: number;
  doneMin: number;
  important: boolean | null;
  urgent: boolean | null;
  plan: TaskPlan | null;
  status: TaskDTO["status"];
}>;

export type BlockCreate = Partial<Omit<BlockDTO, "id" | "workedMin" | "adhoc" | "movedFrom">> & { startAt: string; endAt: string };
export type BlockUpdate = Partial<Omit<BlockDTO, "workedMin" | "adhoc">> & { id: string };

export const api = {
  state: () => call<AppState>("/state"),
  createTask: (input: TaskInput & { title: string }) => call<{ task: TaskDTO }>("/tasks", json("POST", input)),
  updateTask: (id: string, input: TaskInput) => call<{ task: TaskDTO }>(`/tasks/${id}`, json("PATCH", input)),
  deleteTask: (id: string) => call<void>(`/tasks/${id}`, { method: "DELETE" }),
  restoreTask: (id: string) => call<{ task: TaskDTO }>(`/tasks/${id}/restore`, { method: "POST" }),
  logWork: (
    taskId: string,
    input: { minutes: number; source: "timer" | "manual"; blockId?: string; startedAt?: string; endedAt?: string; clientId?: string },
  ) => call<{ logId: string; blockId: string | null; task: TaskDTO }>(`/tasks/${taskId}/work-logs`, json("POST", input)),
  deleteWorkLog: (id: string) => call<void>(`/work-logs/${id}`, { method: "DELETE" }),
  blocks: (input: { create?: BlockCreate[]; update?: BlockUpdate[]; delete?: string[] }) =>
    call<{ blocks: BlockDTO[] }>("/blocks/batch", json("POST", input)),
  setOneThing: (day: string, input: Omit<OneThingDTO, "day">) => call<{ oneThing: OneThingDTO }>(`/one-thing/${day}`, json("PUT", input)),
  clearOneThing: (day: string) => call<void>(`/one-thing/${day}`, { method: "DELETE" }),
  setDayPlan: (day: string, rank: string[]) => call<void>(`/day-plans/${day}`, json("PUT", { rank })),
  updateSettings: (input: Partial<UserSettings>) => call<{ settings: UserSettings }>("/settings", json("PATCH", input)),
  backup: () => call<unknown>("/backup"),
  restore: (data: unknown) => call<{ previous: unknown }>("/backup", json("POST", data)),
  deleteAll: () => call<void>("/data", { method: "DELETE" }),
};
