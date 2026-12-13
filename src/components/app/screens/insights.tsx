"use client";

import { addDays, fmt, streak, ymd } from "@/core/engine";
import type { AppState } from "@/core/model";
import { useApp, useNow } from "../app-context";
import { minutesByDay } from "../sidebar-stats";
import { Empty, Icon, SectionTitle, dayShort } from "../ui";

const DAYS = 14;

/** Everything Insights shows, from the app state alone. */
export function insights(s: AppState, now: Date) {
  const today = ymd(now);
  const byDay = minutesByDay(s.sessions);
  const days = Array.from({ length: DAYS }, (_, i) => addDays(today, i - DAYS + 1));
  const sum = (from: number, to: number) => {
    let m = 0;
    for (let i = from; i < to; i++) m += byDay.get(addDays(today, -i)) ?? 0;
    return m;
  };
  const since = +new Date(`${days[0]}T00:00`);
  const recent = s.sessions.filter((x) => +new Date(x.at) >= since);

  // Start hour of each session (it ends at `at`), weighted by minutes.
  const hours = Array<number>(24).fill(0);
  for (const x of recent) hours[new Date(+new Date(x.at) - x.min * 6e4).getHours()] += x.min;
  const peak = hours.indexOf(Math.max(...hours));

  const perTask = new Map<string, number>();
  for (const x of recent) perTask.set(x.taskId, (perTask.get(x.taskId) ?? 0) + x.min);
  const titles = new Map(s.tasks.map((t) => [t.id, t.title]));
  const tasks = [...perTask]
    .filter(([id]) => titles.has(id))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([id, min]) => ({ id, title: titles.get(id)!, min }));

  // Planned task sessions in the window that already ended: done vs missed.
  const ended = s.blocks.filter((b) => b.type === "task" && !b.adhoc && +new Date(b.startAt) >= since && +new Date(b.endAt) <= +now);
  const done = ended.filter((b) => b.status === "done").length;
  const missed = ended.filter((b) => b.status === "missed").length;

  let longest = 0;
  let run = 0;
  let prev = "";
  for (const d of [...s.focusDays].sort()) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = d;
  }

  return {
    days: days.map((d) => ({ d, min: byDay.get(d) ?? 0 })),
    week: sum(0, 7),
    lastWeek: sum(7, 14),
    sessions: recent.length,
    avg: recent.length ? Math.round(recent.reduce((a, x) => a + x.min, 0) / recent.length) : 0,
    streak: streak(s.focusDays, now),
    longest,
    hours,
    peak: hours[peak] > 0 ? peak : null,
    tasks,
    done,
    missed,
  };
}

const hourLabel = (h: number) => new Date(2000, 0, 1, h).toLocaleTimeString([], { hour: "numeric" });

export function InsightsScreen() {
  const app = useApp();
  const now = useNow(60_000);
  const I = insights(app.state, new Date(now));
  const max = Math.max(60, ...I.days.map((x) => x.min));
  const hmax = Math.max(1, ...I.hours);
  const delta = I.week - I.lastWeek;
  const rate = I.done + I.missed ? Math.round((I.done / (I.done + I.missed)) * 100) : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Insights</h1>
        <p className="hint mt-1">Your last {DAYS} days of focus, from the sessions you&rsquo;ve logged with the timer.</p>
      </div>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="This week" value={fmt(I.week)} hint={I.lastWeek || I.week ? `${delta >= 0 ? "▲" : "▼"} ${fmt(Math.abs(delta))} vs last week` : "No focus yet"} good={delta >= 0} />
        <Stat label="Sessions" value={String(I.sessions)} hint={I.sessions ? `${fmt(I.avg)} on average` : "Start one from Today"} />
        <Stat label="Streak" value={`${I.streak} day${I.streak === 1 ? "" : "s"}`} hint={`Longest: ${I.longest} day${I.longest === 1 ? "" : "s"}`} icon="flame" />
        <Stat label="Plan kept" value={rate === null ? "–" : `${rate}%`} hint={rate === null ? "No planned sessions yet" : `${I.done} done · ${I.missed} missed`} good={rate === null || rate >= 70} />
      </dl>

      <section className="panel p-5" aria-labelledby="ins-days">
        <SectionTitle icon="chart">
          <span id="ins-days">Focus per day</span>
        </SectionTitle>
        <div className="flex h-44 items-end gap-1.5 sm:gap-2" aria-hidden="true">
          {I.days.map(({ d, min }) => (
            <div key={d} className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <span className="text-[10px] tabular-nums text-muted opacity-0 transition-opacity group-hover:opacity-100">{min ? fmt(min) : ""}</span>
              <span
                className={`w-full rounded-t-md transition-[height] duration-500 ${min ? (d === app.today ? "bg-accent" : "bg-primary/80 group-hover:bg-accent") : "bg-line"}`}
                style={{ height: `${min ? Math.max(6, (min / max) * 100) : 2}%` }}
              />
              <span className={`text-[10px] ${d === app.today ? "font-semibold text-accent" : "text-muted"}`}>
                {new Date(`${d}T00:00`).toLocaleDateString([], { weekday: "narrow" })}
              </span>
            </div>
          ))}
        </div>
        <table className="sr-only">
          <caption>Focus minutes per day, last {DAYS} days</caption>
          <tbody>
            {I.days.map(({ d, min }) => (
              <tr key={d}>
                <th scope="row">{dayShort(d)}</th>
                <td>{fmt(min)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section className="panel p-5" aria-labelledby="ins-tasks">
          <SectionTitle icon="task">
            <span id="ins-tasks">Where your time went</span>
          </SectionTitle>
          {I.tasks.length ? (
            <ul className="space-y-3">
              {I.tasks.map((t) => (
                <li key={t.id}>
                  <button type="button" className="w-full text-left" onClick={() => app.open({ kind: "detail", id: t.id })}>
                    <span className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate font-medium">{t.title}</span>
                      <span className="shrink-0 tabular-nums text-muted">{fmt(t.min)}</span>
                    </span>
                    <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-line">
                      <span className="block h-full rounded-full bg-accent" style={{ width: `${(t.min / I.tasks[0].min) * 100}%` }} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <Empty icon="focus" title="No sessions yet">
              Finish a focus session and you&rsquo;ll see which tasks got your time.
            </Empty>
          )}
        </section>

        <section className="panel p-5" aria-labelledby="ins-hours">
          <SectionTitle icon="clock">
            <span id="ins-hours">When you focus</span>
          </SectionTitle>
          {I.peak !== null ? (
            <>
              <p className="text-sm">
                You focus most around <b>{hourLabel(I.peak)}</b>. Try placing hard work there.
              </p>
              <div className="mt-4 grid grid-cols-[repeat(18,1fr)] gap-1" aria-hidden="true">
                {I.hours.slice(6, 24).map((m, i) => (
                  <span
                    key={i}
                    title={`${hourLabel(i + 6)}: ${fmt(m)}`}
                    className="h-8 rounded"
                    style={{ background: m ? `color-mix(in srgb, var(--accent) ${15 + (m / hmax) * 85}%, transparent)` : "var(--border)" }}
                  />
                ))}
              </div>
              <div className="mt-1.5 flex justify-between text-[10px] text-muted" aria-hidden="true">
                <span>6 AM</span>
                <span>12 PM</span>
                <span>6 PM</span>
                <span>11 PM</span>
              </div>
            </>
          ) : (
            <Empty icon="clock" title="Not enough data yet">
              After a few sessions, Focusy shows the hours you focus best.
            </Empty>
          )}
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value, hint, good, icon }: { label: string; value: string; hint: string; good?: boolean; icon?: "flame" }) {
  return (
    <div className="panel p-4">
      <dt className="eyebrow flex items-center gap-1">
        {icon && <Icon name={icon} size={13} className="text-[var(--upcoming)]" />}
        {label}
      </dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
      <dd className={`mt-0.5 text-xs ${good === false ? "text-[var(--urgent)]" : "text-muted"}`}>{hint}</dd>
    </div>
  );
}
