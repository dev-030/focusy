"use client";

import Link from "next/link";
import { addDays, dayStats, fmt, ymd } from "@/core/engine";
import { useApp, useNow } from "./app-context";
import { Icon, dayShort } from "./ui";

/** Minutes focused per local day, from timer sessions. */
export function minutesByDay(sessions: Array<{ at: string; min: number }>) {
  const m = new Map<string, number>();
  for (const s of sessions) {
    const d = ymd(new Date(s.at));
    m.set(d, (m.get(d) ?? 0) + s.min);
  }
  return m;
}

/** Sidebar glance: today's focus vs plan, the last 7 days, and the next deadline. */
export function SidebarStats() {
  const app = useApp();
  const now = useNow(60_000);
  const today = ymd(new Date(now));
  const byDay = minutesByDay(app.state.sessions);
  const focused = byDay.get(today) ?? 0;
  const planned = dayStats(app.world, today, new Date(now)).planned;
  const target = Math.max(planned, focused, 1);
  const pct = Math.min(1, focused / target);
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const next = app.state.tasks
    .filter((t) => t.status === "open" && t.dueDate && t.dueDate >= today)
    .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!))[0];
  const daysTo = next ? Math.round((+new Date(`${next.dueDate}T00:00`) - +new Date(`${today}T00:00`)) / 864e5) : 0;
  const r = 15;
  const c = 2 * Math.PI * r;

  return (
    <div className="mt-6 space-y-2">
      <Link href="/dashboard/insights" className="block rounded-2xl border border-line p-3 transition-colors hover:border-line-strong hover:bg-accent-soft/40">
        <div className="flex items-center gap-3">
          <svg viewBox="0 0 36 36" className="size-11 shrink-0 -rotate-90" aria-hidden="true">
            <circle cx="18" cy="18" r={r} fill="none" stroke="var(--border-strong)" strokeWidth="3.5" />
            <circle
              cx="18"
              cy="18"
              r={r}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray={`${c * pct} ${c}`}
              style={{ transition: "stroke-dasharray .6s ease" }}
            />
          </svg>
          <div className="min-w-0">
            <p className="text-xs text-muted">Focused today</p>
            <p className="font-semibold tabular-nums">
              {fmt(focused)}
              {planned > 0 && <span className="text-xs font-normal text-muted"> / {fmt(planned)} planned</span>}
            </p>
          </div>
        </div>
        <div className="mt-3 flex items-end justify-between gap-1" aria-label="Focus in the last 7 days">
          {week.map((d) => {
            const m = byDay.get(d) ?? 0;
            return (
              <span key={d} className="flex flex-1 flex-col items-center gap-1" title={`${dayShort(d)}: ${fmt(m)}`}>
                <span
                  className={`w-full rounded-sm ${m ? "bg-accent" : "bg-line-strong"} ${d === today ? "ring-1 ring-accent/60 ring-offset-1 ring-offset-bg" : ""}`}
                  style={{ height: `${m ? 6 + Math.min(18, m / 10) : 4}px` }}
                />
                <span className="text-[9px] uppercase text-muted">{new Date(`${d}T00:00`).toLocaleDateString([], { weekday: "narrow" })}</span>
              </span>
            );
          })}
        </div>
        <span className="sr-only">
          {week.map((d) => `${dayShort(d)} ${fmt(byDay.get(d) ?? 0)}`).join(", ")}. Open Insights.
        </span>
      </Link>

      {next && (
        <button
          type="button"
          onClick={() => app.open({ kind: "detail", id: next.id })}
          className="flex w-full items-center gap-3 rounded-2xl border border-line p-3 text-left transition-colors hover:border-line-strong hover:bg-accent-soft/40"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
            <Icon name="deadlines" size={18} />
          </span>
          <span className="min-w-0">
            <span className="block text-xs text-muted">Next deadline</span>
            <span className="block truncate text-sm font-medium">{next.title}</span>
            <span className={`block text-xs ${daysTo <= 1 ? "text-[var(--urgent)]" : "text-muted"}`}>
              {daysTo === 0 ? "Due today" : daysTo === 1 ? "Due tomorrow" : `In ${daysTo} days · ${dayShort(next.dueDate!)}`}
            </span>
          </span>
        </button>
      )}
    </div>
  );
}
