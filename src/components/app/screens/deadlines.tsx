"use client";

import { useEffect, useRef, useState } from "react";
import { feasAll, fmt, openTasks, sev, type Severity } from "@/core/engine";
import { useApp } from "../app-context";
import { TaskRow } from "../task-row";
import { Empty, Icon, dayShort } from "../ui";

type Filter = "all" | Exclude<Severity, "none">;
const FILTERS: Array<[Filter, string, string | null]> = [
  ["all", "All", null],
  ["emg", "Emergency", "var(--emergency)"],
  ["urg", "Urgent", "var(--urgent)"],
  ["upc", "Upcoming", "var(--upcoming)"],
  ["safe", "Safe", "var(--safe)"],
  ["done", "Done", "var(--accent)"],
];

export function DeadlinesScreen() {
  const app = useApp();
  const [f, setF] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const search = useRef<HTMLInputElement>(null);

  // "/" focuses the search box.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key === "/" && !/input|textarea|select/i.test(el.tagName)) {
        e.preventDefault();
        search.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const open = openTasks(app.world).filter((t) => t.dueDate);
  const done = app.state.tasks.filter((t) => t.status === "done" && t.dueDate);
  const counts: Record<Filter, number> = { all: open.length, emg: 0, urg: 0, upc: 0, safe: 0, done: done.length };
  for (const t of open) counts[sev(t) as Filter]++;
  const query = q.trim().toLowerCase();
  const list = (f === "done" ? done : f === "all" ? open : open.filter((t) => sev(t) === f))
    .filter((t) => !query || t.title.toLowerCase().includes(query) || t.notes.toLowerCase().includes(query))
    .sort((a, b) => (f === "done" ? (b.completedAt ?? "").localeCompare(a.completedAt ?? "") : a.dueDate!.localeCompare(b.dueDate!)));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-3xl font-semibold tracking-tight">Deadlines</h1>
        <button type="button" className="btn btn-primary" onClick={() => app.open({ kind: "task" })}>
          <Icon name="plus" size={18} /> Add
        </button>
      </div>

      <Overview />

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 no-scrollbar sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filter by urgency">
        {FILTERS.map(([k, l, c]) => (
          <button key={k} type="button" className="chip shrink-0" aria-pressed={f === k} onClick={() => setF(k)}>
            {c && <i className="size-2 rounded-full" style={{ background: c }} aria-hidden="true" />}
            {l} <b className="text-text">{counts[k]}</b>
          </button>
        ))}
      </div>

      <div className="relative">
        <Icon name="search" size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input ref={search} type="search" className="field pl-10" placeholder="Search deadlines ( / )" aria-label="Search deadlines" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {list.length ? (
        <div className="grid gap-2 xl:grid-cols-2">
          {list.map((t) => (
            <TaskRow key={t.id} t={t} />
          ))}
        </div>
      ) : (
        <Empty icon="deadlines" title={query ? "No matching deadlines" : f === "all" ? "No deadlines yet" : "Nothing in this group"}>
          {f === "all" && !query && "Give a task a deadline and it shows up here, sorted by what's closest."}
        </Empty>
      )}

      <p className="hint">Emergency: today or overdue · Urgent: 1–5 days · Upcoming: 6–9 days · Safe: 10+ days</p>
    </div>
  );
}

function Overview() {
  const app = useApp();
  const L = feasAll(app.world);
  const act = L.filter((x) => x.st !== "done");
  const cnt = (k: string) => act.filter((x) => x.st === k).length;
  const bad = cnt("no");
  const rk = cnt("risk");
  const ok = cnt("on");
  const est = act.reduce((a, x) => a + x.est, 0);
  const pl = act.reduce((a, x) => a + Math.min(x.est, x.done + x.sch), 0);
  const dn = act.reduce((a, x) => a + x.done, 0);
  const un = act.reduce((a, x) => a + x.uns, 0);
  const nx = act[0];
  const P = (v: number) => (est ? Math.round((v / est) * 100) : 0);
  const pill = (c: string, n: number, l: string) =>
    n > 0 && (
      <span className="tag !px-2.5 !py-1" style={{ "--c": c } as React.CSSProperties}>
        {n} {l}
      </span>
    );
  return (
    <button
      type="button"
      onClick={() => app.open({ kind: "feasibility" })}
      className="panel block w-full p-5 text-left transition-colors hover:border-line-strong sm:p-6"
      aria-label="Deadline overview. Open for details and suggested fixes."
    >
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent">
          <Icon name="deadlines" size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Deadline overview</p>
          <p className="hint truncate">
            {act.length} deadline{act.length === 1 ? "" : "s"} tracked
            {nx && ` · Next: ${nx.t.title} (${dayShort(nx.t.dueDate!)})`}
          </p>
        </div>
        <Icon name="chev" className="mt-3 text-muted" />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {act.length === 0 ? (
          <span className="hint">Add an estimate and a deadline to a task to see whether it fits.</span>
        ) : !bad && !rk ? (
          <span className="tag !px-2.5 !py-1" style={{ "--c": "var(--ok)" } as React.CSSProperties}>
            <Icon name="check" size={13} /> All on track
          </span>
        ) : (
          <>
            {pill("var(--ok)", ok, "on track")}
            {pill("var(--warn)", rk, "at risk")}
            {pill("var(--bad)", bad, "not feasible")}
          </>
        )}
      </div>
      {est > 0 && (
        <>
          <div className="relative mt-4 h-2.5 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--text)_9%,transparent)]" role="img" aria-label={`${P(pl)}% planned, ${P(dn)}% completed`}>
            <i className="absolute inset-y-0 left-0 rounded-full bg-accent/40" style={{ width: `${P(pl)}%` }} />
            <i className="absolute inset-y-0 left-0 rounded-full bg-[var(--ok)]" style={{ width: `${P(dn)}%` }} />
          </div>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <i className="size-2 rounded-full bg-accent/60" /> Planned {fmt(pl)} ({P(pl)}%)
            </span>
            <span className="flex items-center gap-1.5">
              <i className="size-2 rounded-full bg-[var(--ok)]" /> Done {fmt(dn)} ({P(dn)}%)
            </span>
          </div>
        </>
      )}
      {un > 0 && <p className="mt-3 text-sm text-[var(--warn)]">⚠ {fmt(un)} not scheduled yet. Open for suggested fixes.</p>}
    </button>
  );
}
