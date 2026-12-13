"use client";

import { useState } from "react";
import { addDays, blocksOn, dayNum, dmin, fmt, overlaps, taskById, ymd } from "@/core/engine";
import { useApp } from "../app-context";
import { TimeGrid } from "../time-grid";
import { DateNav } from "../date-nav";
import { GlassGlow, Icon, MiniPlay, dayMed, timeOf } from "../ui";

/** Week calendar: a time grid on tablets and desktops, a day-by-day agenda on phones. */
export function WeekView() {
  const app = useApp();
  const [wk, setWk] = useState(0);
  const base = addDays(app.today, wk * 7);
  const dow = new Date(`${base}T00:00`).getDay();
  const start = addDays(base, -((dow - app.settings.weekStart + 7) % 7));
  const weekOf = (d: string) => addDays(d, -((new Date(`${d}T00:00`).getDay() - app.settings.weekStart + 7) % 7));
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const end = days[6];
  // "Dec 14 – 20, 2026", or "Nov 30 – Dec 6, 2026" when the week spans two months.
  const md = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T00:00`).toLocaleDateString([], o);
  const title = `${md(start, { month: "short", day: "numeric" })} – ${
    start.slice(5, 7) === end.slice(5, 7) ? md(end, { day: "numeric" }) : md(end, { month: "short", day: "numeric" })
  }, ${end.slice(0, 4)}`;
  const planned = days.reduce((a, d) => a + blocksOn(app.world, d).filter((b) => b.type === "task" && b.status !== "missed").reduce((s, b) => s + dmin(b), 0), 0);

  return (
    <div className="relative isolate space-y-4">
      <GlassGlow className="inset-x-0 top-0 h-[30rem]" />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <DateNav
          unit="week"
          label={wk === 0 ? "This week" : wk === 1 ? "Next week" : wk === -1 ? "Last week" : title}
          sub={Math.abs(wk) <= 1 ? title : undefined}
          onPrev={() => setWk(wk - 1)}
          onNext={() => setWk(wk + 1)}
          value={start}
          today={app.today}
          weekStart={app.settings.weekStart}
          onPick={(d) => setWk(Math.round((Date.parse(weekOf(d)) - Date.parse(weekOf(app.today))) / (7 * 864e5)))}
        />
        <p className="text-sm text-muted">
          <b className="font-semibold text-text tabular-nums">{fmt(planned)}</b> of task sessions planned
        </p>
        <button type="button" className="btn btn-primary btn-glass ml-auto" onClick={() => app.open({ kind: "block", day: days.includes(app.today) ? app.today : start })}>
          <Icon name="plus" size={18} /> Add block
        </button>
      </div>

      <div className="hidden lg:block">
        <TimeGrid key={start} days={days} ppm={0.9} />
      </div>

      {/* Phones and tablets: agenda */}
      <div className="grid gap-3 sm:grid-cols-2 lg:hidden">
        {days.map((d) => {
          const list = blocksOn(app.world, d);
          const ov = overlaps(list);
          const past = dayNum(d) < dayNum(app.today);
          return (
            <section key={d} className={`glass p-4 ${past ? "opacity-70" : ""}`} aria-label={dayMed(d)}>
              <div className="mb-3 flex items-center gap-2">
                <button type="button" className="flex items-baseline gap-2 text-sm hover:underline" onClick={() => app.goFocus("day", d)}>
                  <span className={`font-semibold ${d === app.today ? "text-accent" : ""}`}>{d === app.today ? "Today" : dayMed(d)}</span>
                  {d === app.today && <span className="text-muted">{dayMed(d)}</span>}
                </button>
                <button type="button" className="btn btn-quiet btn-icon !size-8 !min-h-8 ml-auto" onClick={() => app.open({ kind: "block", day: d })} aria-label={`Add block on ${dayMed(d)}`}>
                  <Icon name="plus" size={16} />
                </button>
              </div>
              {list.length ? (
                <ul className="space-y-1.5">
                  {list.map((b) => {
                    const t = taskById(app.world, b.taskId);
                    const label = b.type === "task" ? (t?.title ?? "Task") : b.title || (b.type === "shift" ? "Commitment" : "Break");
                    return (
                      <li
                        key={b.id}
                        className={`group flex items-center gap-2 rounded-xl py-2 pl-3 pr-2 transition-colors hover:bg-white/[0.08] ${ov.has(b.id) ? "bg-[var(--bad)]/10 ring-1 ring-inset ring-[var(--bad)]/50" : "bg-white/[0.04]"}`}
                      >
                        <button type="button" className="min-w-0 flex-1 text-left" onClick={() => app.open({ kind: "block", id: b.id })}>
                          <span className={`flex items-center gap-1.5 text-sm font-medium ${b.status === "missed" ? "text-muted line-through" : ""}`}>
                            {b.status === "done" && <Icon name="check" size={14} className="shrink-0 text-[var(--ok)]" />}
                            <span className="truncate">{label}</span>
                          </span>
                          <span className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted">
                            <span className="tabular-nums">
                              {timeOf(b.startAt)} – {timeOf(b.endAt)}
                            </span>
                            {b.type === "shift" && <span className="tag">Commitment</span>}
                            {b.status === "missed" && <span className="tag">Missed</span>}
                            {ov.has(b.id) && <span className="text-[var(--bad)]">Overlaps</span>}
                          </span>
                        </button>
                        {b.type === "task" && b.status === "planned" && t && ymd(new Date(b.startAt)) >= app.today && (
                          <MiniPlay label={`Start focus: ${t.title}`} onClick={() => app.startFocus({ taskId: t.id, blockId: b.id })} />
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-sm text-muted">Nothing planned.</p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
