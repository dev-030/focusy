"use client";

import type { TaskDTO } from "@/core/model";
import { daysLeft, fmt, progress, remaining } from "@/core/engine";
import { useApp } from "./app-context";
import { Icon, PrioTag, Progress, SevTag, dayShort, progColor } from "./ui";

/** One task in a list: done toggle, title, tags, deadline and progress. Opens the detail sheet. */
export function TaskRow({ t, compact = false, draggable = false }: { t: TaskDTO; compact?: boolean; draggable?: boolean }) {
  const app = useApp();
  const done = t.status === "done";
  const p = progress(t);
  const r = remaining(t);
  const d = t.dueDate ? daysLeft(t.dueDate) : null;
  const dueLabel = d === null ? null : d < 0 ? `${-d}d overdue` : d === 0 ? "Today" : d === 1 ? "Tomorrow" : `${d} days`;
  return (
    <div
      className={`group flex items-start gap-3 rounded-2xl border border-line bg-bg-raised/40 p-3 transition-colors hover:border-line-strong ${done ? "opacity-60" : ""}`}
      draggable={draggable}
      onDragStart={
        draggable
          ? (e) => {
              e.dataTransfer.setData("text/focusy-task", t.id);
              e.dataTransfer.effectAllowed = "move";
            }
          : undefined
      }
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={done ? `Mark “${t.title}” as not done` : `Mark “${t.title}” as done`}
        onClick={() => app.toggleDone(t.id)}
        className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border-2 transition-[background-color,border-color,color,transform] duration-200 hover:scale-110 active:scale-90 ${
          done ? "border-accent bg-accent text-white" : "border-line-strong hover:border-accent"
        }`}
      >
        {done && <Icon name="check" size={14} className="pop" />}
      </button>
      <button type="button" className="min-w-0 flex-1 text-left" onClick={() => app.open({ kind: "detail", id: t.id })}>
        <span className={`block font-medium leading-snug ${done ? "line-through" : ""}`}>{t.title}</span>
        <span className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
          <PrioTag t={t} />
          {!compact && <SevTag t={t} />}
          {dueLabel && (
            <span>
              {dueLabel}
              {!compact && ` · ${dayShort(t.dueDate!)}`}
            </span>
          )}
          {t.estMin > 0 && <span>· {r ? `${fmt(r)} left` : "estimate reached"}</span>}
          {app.oneThingId === t.id && (
            <span className="tag" style={{ "--c": "var(--accent)" } as React.CSSProperties}>
              ★ One Thing
            </span>
          )}
        </span>
        {t.estMin > 0 && !compact && (
          <span className="mt-2 block max-w-sm">
            <Progress value={p} color={progColor(p)} />
          </span>
        )}
      </button>
    </div>
  );
}
