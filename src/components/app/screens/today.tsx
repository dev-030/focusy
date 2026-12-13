"use client";

import Link from "next/link";
import { addDays, dmin, flexSuggest, fmt, ms, prioTier, quad, streak, taskById, ymd, PRIO_NAMES } from "@/core/engine";
import { useApp, useNow } from "../app-context";
import { MiniScene, Ridges } from "../scenes";
import { clock, leftMs, sessMs } from "../session";
import { Icon, P_COLORS, PlayButton, PrioTag, dayLong, dayShort, timeOf } from "../ui";

export function TodayScreen() {
  const app = useApp();
  const now = useNow(1000);
  const d = new Date(now);
  const greet = d.getHours() < 12 ? "Good morning" : d.getHours() < 18 ? "Good afternoon" : "Good evening";
  const n = streak(app.state.focusDays, d);
  const z = app.session.session;
  const t = taskById(app.world, app.oneThingId);
  const same = !!(z && t && z.taskId === t.id);
  const cb = !z && t && app.session.climbBreak?.taskId === t.id ? app.session.climbBreak : null;
  const otherSession = z && !same ? z : null;
  const doneNow = t ? t.doneMin + (same && z ? sessMs(z, now) / 6e4 : 0) : 0;
  const pct = t && t.estMin > 0 ? Math.min(1, doneNow / t.estMin) : 0;

  const up = app.state.blocks
    .filter((b) => b.taskId && b.type === "task" && b.status === "planned" && b.id !== z?.blockId && ms(b.endAt) > now)
    .sort((a, b) => a.startAt.localeCompare(b.startAt))
    .slice(0, 3);
  const fx = flexSuggest(app.world, d, 2, !!z);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{greet}</h1>
          <p className="mt-1 text-muted">{dayLong(app.today)}</p>
        </div>
        {n > 0 && (
          <span className="tag !px-3 !py-1.5 !text-xs" style={{ "--c": "var(--p2)" } as React.CSSProperties} title="Days in a row with focus time">
            <Icon name="flame" size={14} /> {n} day streak
          </span>
        )}
      </header>

      {otherSession && (
        <div className="panel flex items-center gap-3 p-3 pl-4">
          <span className={`size-2 rounded-full ${otherSession.resumedAt ? "animate-pulse bg-[var(--ok)]" : "bg-muted"}`} aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate text-sm">{otherSession.title}</span>
          <b className="font-mono text-sm tabular-nums">{clock(leftMs(otherSession, now))}</b>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => app.goFocus("one")}>
            Continue
          </button>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        {/* One Thing */}
        <section
          aria-label="Your One Thing"
          className="panel @container relative isolate overflow-hidden !border-0"
          // Night scene in both themes, so keep text light.
          style={{ "--text": "#f1edff", "--muted": "#b9b0dc", "--border": "rgba(255,255,255,.1)", "--border-strong": "rgba(255,255,255,.2)", color: "var(--text)" } as React.CSSProperties}
        >
          <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(90%_120%_at_85%_0%,#4a2fa8,transparent_55%),linear-gradient(180deg,#130b33,#1f1452)]" aria-hidden="true">
            <div className="absolute inset-0 opacity-70 [background-image:radial-gradient(1.2px_1.2px_at_8%_22%,#fff,transparent),radial-gradient(1px_1px_at_22%_10%,#fff,transparent),radial-gradient(1px_1px_at_36%_30%,#fff,transparent),radial-gradient(1.4px_1.4px_at_48%_14%,#fff,transparent),radial-gradient(1px_1px_at_58%_36%,#fff,transparent),radial-gradient(1px_1px_at_66%_8%,#fff,transparent),radial-gradient(1.2px_1.2px_at_92%_42%,#fff,transparent),radial-gradient(1px_1px_at_14%_48%,#fff,transparent)]" />
            <Ridges className="absolute inset-x-0 bottom-0 h-[38%] w-full" />
            <div className="absolute inset-x-0 top-0 h-48 [mask-image:linear-gradient(to_bottom,black_60%,transparent)] @lg:inset-x-auto @lg:-bottom-1 @lg:top-0 @lg:right-0 @lg:h-auto @lg:w-[52%] @lg:[mask-image:linear-gradient(to_right,transparent_12%,black_48%)]">
              <MiniScene fit="xMaxYMax meet" moving={!!(same && z?.resumedAt)} progress={pct} />
            </div>
          </div>

          <div className="relative flex flex-col gap-6 p-6 pt-40 @lg:min-h-80 @lg:max-w-[60%] @lg:justify-center @lg:p-8">
            <p className="flex items-center gap-2 text-sm font-medium text-[#c9b8ff]">
              <Icon name="target" size={16} /> Your one thing today
            </p>
            {t ? (
              <>
                <div className="-mt-3 space-y-3">
                  <h2 className="text-[1.6rem] font-bold leading-[1.15] tracking-tight text-balance @lg:text-[2rem]">{t.title}</h2>
                  <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
                    {quad(t) === "ns" ? (
                      <span className="tag">Unsorted · set priority in Matrix</span>
                    ) : (
                      <span className="tag" style={{ "--c": P_COLORS[prioTier(t)] } as React.CSSProperties}>
                        P{prioTier(t) + 1} {PRIO_NAMES[prioTier(t)]}
                      </span>
                    )}
                    <span className="tag" style={{ "--c": t.dueDate && t.dueDate <= addDays(app.today, 1) ? "#ff9fb8" : "#c9b8ff" } as React.CSSProperties}>
                      <Icon name="cal" size={13} />
                      {t.dueDate ? dueText(t.dueDate, app.today) : "No deadline"}
                    </span>
                  </p>
                </div>

                <div className="space-y-5">
                  {t.estMin > 0 ? (
                    <div className="max-w-sm space-y-3">
                      <p className="text-[0.95rem] leading-relaxed text-pretty text-muted">
                        {pct >= 1 ? (
                          <>
                            <b className="font-semibold text-[var(--ok)]">Summit reached.</b> {fmt(Math.floor(doneNow))} of focus on this one.
                          </>
                        ) : (
                          <>
                            <b className="font-semibold text-[var(--text)]">{fmt(Math.floor(doneNow))}</b> of {fmt(t.estMin)} done,{" "}
                            <b className="font-semibold text-[#ffc66a]">{fmt(Math.ceil(t.estMin - doneNow))}</b> to the summit.
                          </>
                        )}
                      </p>
                      <div className="h-1.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label="Task progress" aria-valuenow={Math.round(pct * 100)} aria-valuemin={0} aria-valuemax={100}>
                        <div className="h-full rounded-full bg-[linear-gradient(90deg,#8b6cff,#ffc66a)] transition-[width] duration-700" style={{ width: `${pct * 100}%` }} />
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-muted">No time estimate yet</p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => (same || cb ? app.goFocus("one") : app.startFocus({ taskId: t.id, min: app.session.one?.taskId === t.id ? app.session.one.min : undefined }))}
                    >
                      <Icon name="play" size={16} filled />
                      {same && z ? (z.resumedAt ? "Open timer" : "Resume") : cb ? (cb.state === "break" ? "Back from break" : "Continue") : "Start focus"}
                      {same && z && <span className="rounded-full bg-white/15 px-2 py-0.5 text-xs font-medium tabular-nums">{clock(leftMs(z, now))}</span>}
                    </button>
                    <button type="button" className="btn btn-ghost" onClick={() => app.open({ kind: "picker" })}>
                      <Icon name="swap" size={18} /> Change
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="-mt-3 space-y-2">
                  <h2 className="text-[1.6rem] font-bold leading-[1.15] tracking-tight text-balance @lg:text-[2rem]">Choose your One Thing for today.</h2>
                  <p className="text-sm text-muted">One priority. Everything else can wait.</p>
                </div>
                <div>
                  <button type="button" className="btn btn-primary" onClick={() => app.open({ kind: "picker" })}>
                    <Icon name="target" size={18} /> Pick a task
                  </button>
                </div>
              </>
            )}
          </div>
        </section>

        {/* Next up */}
        <section aria-labelledby="next-up" className="panel flex flex-col p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 id="next-up" className="flex items-center gap-2 text-base font-semibold">
              <Icon name="cal" size={18} className="text-accent" /> Next up
            </h2>
            <Link href="/dashboard/focus?v=day" className="btn btn-quiet btn-sm">
              View day <Icon name="chev" size={14} />
            </Link>
          </div>
          {up.length ? (
            <ul className="space-y-2">
              {up.map((b) => {
                const x = taskById(app.world, b.taskId)!;
                const bd = ymd(new Date(b.startAt));
                const day = bd === app.today ? "" : bd === addDays(app.today, 1) ? "Tomorrow · " : `${new Date(b.startAt).toLocaleDateString([], { weekday: "short" })} · `;
                return (
                  <li key={b.id} className="flex items-center gap-3 rounded-2xl border border-line p-3" style={{ borderLeft: `3px solid ${P_COLORS[prioTier(x)]}` }}>
                    <button type="button" className="min-w-0 flex-1 text-left" onClick={() => app.open({ kind: "block", id: b.id })}>
                      <span className="block truncate font-medium">{x.title}</span>
                      <span className="text-xs text-muted">
                        {day}
                        {timeOf(b.startAt)} – {timeOf(b.endAt)} · {dmin(b)} min
                      </span>
                    </button>
                    <PlayButton label={`Start focus: ${x.title}`} onClick={() => app.startFocus({ taskId: x.id, blockId: b.id })} />
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="flex flex-1 flex-col items-start justify-center gap-2 text-sm text-muted">
              No upcoming sessions.
              <Link href="/dashboard/focus?v=week" className="font-semibold text-accent hover:underline">
                Open calendar ›
              </Link>
            </p>
          )}

          {fx.length > 0 && (
            <div className="mt-5 border-t border-line pt-4">
              <p className="eyebrow mb-2 flex items-center gap-1.5">
                <Icon name="clock" size={13} /> Free time · when time allows
              </p>
              <ul className="space-y-2">
                {fx.map((x) => (
                  <li key={x.t.id} className="flex items-center gap-2 rounded-2xl border border-dashed border-line p-3">
                    <div className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{x.t.title}</span>
                      <span className="text-xs text-muted">
                        {timeOf(x.startAt)} – {timeOf(x.endAt)} · {x.min} min · <PrioTag t={x.t} />
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() =>
                        void app.changeBlocks(
                          { create: [{ taskId: x.t.id, type: "task", startAt: x.startAt.toISOString(), endAt: x.endAt.toISOString(), origin: "manual" }] },
                          `Added at ${timeOf(x.startAt)}`,
                        )
                      }
                      aria-label={`Add to plan: ${x.t.title}`}
                    >
                      Add
                    </button>
                    <PlayButton label={`Focus now: ${x.t.title}`} onClick={() => app.startFocus({ taskId: x.t.id, min: x.min })} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function dueText(due: string, today: string) {
  const d = Math.round((Date.parse(due) - Date.parse(today)) / 864e5);
  if (d < 0) return `Overdue by ${-d} day${d === -1 ? "" : "s"}`;
  return d === 0 ? "Due today" : d === 1 ? "Due tomorrow" : `Due ${dayShort(due)}`;
}
