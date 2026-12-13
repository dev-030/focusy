"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { TaskDTO } from "@/core/model";
import { bucketList, climb, dueText, fmt, streak, sugMin, taskById, todayBucket } from "@/core/engine";
import { useApp, useNow } from "../app-context";
import { ClimbScene } from "../scenes";
import { sortRow, useSortable } from "../sortable";
import { clock, leftMs, sessMs, sessionStore } from "../session";
import { GlassGlow, Icon, MiniPlay, PrioTag, dayShort, timeOf } from "../ui";
import { DayView } from "./day";
import { WeekView } from "./week";

type View = "one" | "day" | "week";
const TABS: Array<[View, string, "target" | "clock" | "cal"]> = [
  ["one", "One Thing", "target"],
  ["day", "Day", "clock"],
  ["week", "Week", "cal"],
];

export function FocusScreen() {
  const app = useApp();
  const sp = useSearchParams();
  const router = useRouter();
  const v = (sp.get("v") as View | null) ?? app.settings.focusView ?? "one";
  const urlView: View = TABS.some(([k]) => k === v) ? v : "one";
  // Switch at once on click; the URL catches up a moment later.
  const [view, setView] = useState(urlView);
  const [seen, setSeen] = useState(urlView);
  if (urlView !== seen) {
    setSeen(urlView);
    setView(urlView);
  }
  const idx = TABS.findIndex(([k]) => k === view);
  // Slide direction follows the tabs: moving right brings the next view in from the right.
  const [anim, setAnim] = useState({ idx, dir: 0 });
  if (anim.idx !== idx) setAnim({ idx, dir: idx > anim.idx ? 1 : -1 });
  const n = streak(app.state.focusDays);

  function go(next: View) {
    setView(next);
    router.replace(`/dashboard/focus?v=${next}${sp.get("d") ? `&d=${sp.get("d")}` : ""}`, { scroll: false });
    if (app.settings.focusView !== next) app.updateSettings({ focusView: next });
  }

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-3xl font-semibold tracking-tight">
          {view === "one" ? "One Thing Mode" : view === "day" ? "Day" : "Week"}
        </h1>
        {view !== "one" && <SessionChip onOpen={() => go("one")} />}
        {n > 0 && (
          <span className="tag !px-3 !py-1.5" style={{ "--c": "var(--p2)" } as React.CSSProperties}>
            <Icon name="flame" size={14} /> {n} day streak
          </span>
        )}
        <div
          role="tablist"
          aria-label="Focus view"
          className="glass relative grid h-11 w-full grid-cols-3 !rounded-full !border-white/[0.14] p-1 sm:w-auto"
        >
          {/* One frosted pill that slides under the selected tab. */}
          <span
            aria-hidden="true"
            className="absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-full border border-white/[0.16] bg-[linear-gradient(180deg,rgba(150,124,255,0.55),rgba(108,76,240,0.32))] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] backdrop-blur-md transition-transform duration-300 ease-[cubic-bezier(0.2,0,0,1)]"
            style={{ transform: `translateX(${idx * 100}%)` }}
          />
          {TABS.map(([k, l, ic]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={view === k}
              onClick={() => go(k)}
              className={`relative flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-medium transition-colors duration-300 sm:gap-2 sm:px-5 ${
                view === k ? "text-white" : "text-muted hover:text-text"
              }`}
            >
              <Icon name={ic} size={16} />
              {l}
            </button>
          ))}
        </div>
      </div>
      <div key={view} className={anim.dir > 0 ? "view-in-right" : anim.dir < 0 ? "view-in-left" : ""}>
        {view === "one" ? <OneThingMode /> : view === "day" ? <DayView /> : <WeekView />}
      </div>
    </div>
  );
}

/** The running timer, shown beside the view tabs on Day and Week (One Thing Mode has it in the scene). */
function SessionChip({ onOpen }: { onOpen: () => void }) {
  const app = useApp();
  const now = useNow(1000);
  const z = app.session.session;
  if (!z) return null;
  const running = !!z.resumedAt;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="glass flex h-9 items-center gap-2 !rounded-full pl-3 pr-3.5 text-sm transition-colors hover:bg-white/[0.06]"
      aria-label={`${z.title}, ${clock(leftMs(z, now))} left${running ? "" : ", paused"}. Open One Thing Mode.`}
    >
      <span className={`size-2 rounded-full ${running ? "animate-pulse bg-[var(--ok)]" : "bg-muted"}`} aria-hidden="true" />
      <span className="max-w-[10rem] truncate text-muted">{z.title}</span>
      <b className="font-semibold tabular-nums">{clock(leftMs(z, now))}</b>
    </button>
  );
}

/** Which task One Thing Mode shows: the running session, the chosen task, today's One Thing, else the top task. */
function useFocusTask(): TaskDTO | null {
  const app = useApp();
  const s = app.session;
  const z = s.session && taskById(app.world, s.session.taskId);
  if (z) return z;
  const one = s.one && taskById(app.world, s.one.taskId);
  if (one && one.status === "open") return one;
  const p = taskById(app.world, app.oneThingId);
  if (p) return p;
  return bucketList(app.world).find((t) => !(t.estMin > 0 && t.doneMin >= t.estMin)) ?? null;
}

const LENGTHS = [5, 15, 25, 30, 45, 60, 90];

function OneThingMode() {
  const app = useApp();
  const now = useNow(1000);
  const t = useFocusTask();
  const [full, setFull] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const z = app.session.session;
  const mine = z && t && z.taskId === t.id ? z : null;
  const cb = !z && t && app.session.climbBreak?.taskId === t.id ? app.session.climbBreak : null;
  const last = !z && t && app.session.lastDone?.taskId === t.id ? app.session.lastDone : null;
  const sm = mine
    ? Math.round(mine.plannedMs / 6e4)
    : app.session.one?.taskId === t?.id && app.session.one?.min
      ? app.session.one.min
      : t
        ? sugMin(app.world, t)
        : 25;
  const cl = climb(t, sm);
  const liveMin = mine ? sessMs(mine, now) / 6e4 : 0;
  const prog = cl.est ? Math.min(1, (cl.done + liveMin) / cl.est) : mine ? Math.min(1, sessMs(mine, now) / mine.plannedMs) : 0;
  const summit = !z && cl.est > 0 && cl.done >= cl.est;
  const mv = mine?.mv?.state;

  // Keep the screen awake while focusing (where supported).
  useEffect(() => {
    if (!mine?.resumedAt || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    navigator.wakeLock
      .request("screen")
      .then((l) => (lock = l))
      .catch(() => {});
    return () => void lock?.release().catch(() => {});
  }, [mine?.resumedAt]);

  // Show the countdown in the browser tab.
  useEffect(() => {
    if (!mine) return;
    const prev = document.title;
    document.title = `${mine.resumedAt ? clock(leftMs(mine, now)) : "Paused"} · ${mine.title}`;
    return () => {
      document.title = prev;
    };
  }, [mine, now]);

  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFull(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [full]);

  if (!t)
    return (
      <div className="panel flex flex-col items-center gap-3 p-10 text-center">
        <Icon name="target" size={32} className="text-accent" />
        <p className="text-lg font-semibold">Nothing to focus on yet</p>
        <p className="hint">Add a task and it will appear here.</p>
        <button type="button" className="btn btn-primary btn-glass" onClick={() => app.open({ kind: "task" })}>
          <Icon name="plus" size={18} /> Add task
        </button>
      </div>
    );

  const start = () => app.startFocus({ taskId: t.id, min: sm });
  const setLen = (m: number) => sessionStore.set({ one: { taskId: t.id, min: m } });

  return (
    <div className="space-y-5">
      {/* Task header spans both columns, so the scene and the side cards start on the same line. */}
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl font-semibold leading-tight tracking-tight text-balance">{t.title}</h2>
          <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
            <PrioTag t={t} long />
            <span className="flex items-center gap-1.5">
              <Icon name="cal" size={14} />
              {t.dueDate ? `Due ${dayShort(t.dueDate)}, ${dueText(t)}` : "No deadline"}
            </span>
          </p>
        </div>
        {!z && (
          <button
            type="button"
            className="glass flex h-10 shrink-0 items-center gap-2 !rounded-full !border-white/[0.14] px-4 text-sm font-medium text-muted transition-colors hover:text-text"
            onClick={() => app.open({ kind: "picker" })}
            aria-label="Change task"
          >
            <Icon name="swap" size={16} /> <span className="hidden sm:inline">Change task</span>
          </button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem] xl:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-5">
          {/* Scene */}
          <div
            className={
              full
                ? "fixed inset-0 z-[55] bg-black"
                : `relative h-56 w-full overflow-hidden sm:h-auto sm:aspect-[600/330] rounded-3xl ring-2 transition-shadow ${dragOver ? "ring-accent" : "ring-transparent"}`
            }
            data-focus-drop
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes("text/focusy-task")) {
                e.preventDefault();
                setDragOver(true);
              }
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              setDragOver(false);
              const id = e.dataTransfer.getData("text/focusy-task");
              if (id)
                app.startFocus({
                  taskId: id,
                  min: sugMin(app.world, taskById(app.world, id)!),
                });
            }}
          >
            <ClimbScene progress={prog} checkpoints={cl.cps} moving={!!mine?.resumedAt} resting={!!cb || mv === "break"} />
            {dragOver && (
              <p className="absolute inset-x-0 top-4 mx-auto w-max rounded-full bg-black/60 px-4 py-1.5 text-sm text-white">
                Drop to focus on this
              </p>
            )}
            <div className="absolute right-3 top-3 flex gap-2">
              <button
                type="button"
                className="btn btn-sm border border-white/20 bg-black/40 text-white backdrop-blur"
                onClick={() => setFull(!full)}
                aria-label={full ? "Exit full screen" : "Enlarge the climb"}
              >
                <Icon name={full ? "x" : "expand"} size={16} />
                {full && "Minimize"}
              </button>
            </div>
            {(mine || full) && (
              <div className="absolute inset-x-0 bottom-0 flex flex-col items-center bg-gradient-to-t from-black/70 to-transparent px-4 pb-4 pt-10 text-white">
                <span className="text-4xl font-semibold tracking-tight tabular-nums sm:text-6xl" role="timer" aria-live="off">
                  {mine ? (mv === "break" ? clock((mine.mv.breakEnd ?? 0) - now) : clock(leftMs(mine, now))) : clock(sm * 6e4)}
                </span>
                <span className="mt-1 text-xs text-white/75">
                  {mv === "break"
                    ? "Movement break"
                    : mv === "ready"
                      ? "Break over"
                      : mine?.resumedAt
                        ? `Session ${cl.idx} of ${cl.N}`
                        : mine
                          ? "Paused"
                          : "Ready"}
                </span>
                {full && mine && (
                  <button
                    type="button"
                    className="btn btn-sm mt-3 bg-white/15 text-white"
                    onClick={mine.resumedAt ? app.pause : app.resume}
                  >
                    {mine.resumedAt ? "Pause" : "Resume"}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Progress */}
          <div className="space-y-2.5">
            <p className="text-sm text-muted">
              {cl.est ? (
                prog >= 1 ? (
                  <b className="font-semibold text-[var(--ok)]">Summit reached.</b>
                ) : (
                  <>
                    <b className="font-semibold text-[var(--text)]">{fmt(Math.floor(cl.done + liveMin))}</b> of {fmt(cl.est)} done,{" "}
                    <b className="font-semibold text-[var(--upcoming)]">{fmt(Math.ceil(cl.est - cl.done - liveMin))}</b> to the summit.
                  </>
                )
              ) : mine ? (
                `${Math.floor(liveMin)} min this session. No estimate, so the climb is open-ended.`
              ) : (
                "No estimate, so the climb is open-ended."
              )}
            </p>
            <div
              className="h-1.5 overflow-hidden rounded-full bg-line"
              role="progressbar"
              aria-label="Task progress"
              aria-valuenow={Math.round(prog * 100)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-[linear-gradient(90deg,var(--accent),#ffc66a)] transition-[width] duration-700"
                style={{ width: `${prog * 100}%` }}
              />
            </div>
          </div>

          {/* Controls */}
          <div aria-live="polite">
            {summit ? (
              <Card tone="ok" title="Mountain conquered!" body={`You've completed ${fmt(cl.done)} of focused work on this task.`}>
                <button type="button" className="btn btn-primary" onClick={() => app.open({ kind: "picker" })}>
                  Climb another
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => app.toggleDone(t.id)}>
                  <Icon name="check" size={16} /> Mark task done
                </button>
              </Card>
            ) : cb ? (
              <Card
                title={cb.state === "ready" ? "Break over" : `Break time · ${clock(cb.end - now)}`}
                body={
                  cb.state === "ready"
                    ? "Ready when you are. Your next session won't start by itself."
                    : "Stand up, stretch, sip some water. Break time never counts as focus work."
                }
              >
                {cb.state === "ready" ? (
                  <button type="button" className="btn btn-primary" onClick={() => app.climbAction("resume")}>
                    <Icon name="play" size={14} filled /> Resume climb
                  </button>
                ) : (
                  <button type="button" className="btn btn-ghost" onClick={() => app.climbAction("skip")}>
                    Skip break
                  </button>
                )}
                <button type="button" className="btn btn-quiet" onClick={() => app.climbAction("end")}>
                  End climb
                </button>
                {last && (
                  <button type="button" className="btn btn-quiet" onClick={() => void app.undoLast()}>
                    Undo last session
                  </button>
                )}
              </Card>
            ) : last ? (
              <Card
                tone="ok"
                title={`${last.minutes} minutes saved ✓`}
                body={t.estMin > 0 ? `${fmt(Math.max(0, t.estMin - t.doneMin))} remaining.` : "Nice work."}
              >
                <button type="button" className="btn btn-primary" onClick={start}>
                  Start another
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => sessionStore.set({ lastDone: null })}>
                  Done
                </button>
                <button type="button" className="btn btn-quiet" onClick={() => void app.undoLast()}>
                  Undo
                </button>
              </Card>
            ) : (
              <div className="relative isolate flex flex-col items-center gap-4">
                {/* Colour under the controls so their frosted glass has something to blur. */}
                <div
                  className="pointer-events-none absolute left-1/2 top-2 -z-10 h-24 w-72 -translate-x-1/2 rounded-full bg-[#6c4cf0]/30 blur-3xl"
                  aria-hidden="true"
                />
                {mv === "break" && <p className="text-sm text-muted">Stand up, stretch, or walk around.</p>}
                {mv === "ready" && <p className="text-sm text-muted">Ready to focus again?</p>}
                {/* Control bar: one dark-glass capsule, play in the middle. */}
                <div className="glass flex items-center gap-1.5 !rounded-full !border-white/[0.14] p-1.5">
                  <button
                    type="button"
                    className="h-16 min-w-28 rounded-full border border-white/[0.08] bg-white/[0.045] px-7 text-sm font-medium text-muted shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition hover:bg-white/[0.09] hover:text-text active:scale-95"
                    onClick={() => (mine ? app.adjust(5) : setLen(sm + 5))}
                    aria-label="Add 5 minutes"
                  >
                    +5 min
                  </button>
                  <button
                    type="button"
                    onClick={mine ? (mv === "break" ? () => app.moveAction("resume") : mine.resumedAt ? app.pause : app.resume) : start}
                    aria-label={
                      mine ? (mv === "break" ? "Skip break" : mine.resumedAt ? "Pause" : "Resume focus") : `Start focus, ${sm} minutes`
                    }
                    className="grid size-16 place-items-center rounded-full border border-white/20 bg-[linear-gradient(160deg,rgba(160,136,255,0.75),rgba(108,76,240,0.55))] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),inset_0_-8px_16px_-8px_rgba(40,20,120,0.5)] backdrop-blur-md transition hover:brightness-110 active:scale-95"
                  >
                    {mine?.resumedAt ? (
                      <Icon name="pause" size={26} className="[stroke-width:3]" />
                    ) : (
                      <Icon name="play" size={26} filled className="translate-x-0.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    className="h-16 min-w-28 rounded-full border border-white/[0.08] bg-white/[0.045] px-7 text-sm font-medium text-muted shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition hover:bg-white/[0.09] hover:text-text active:scale-95"
                    onClick={() => (mine ? app.adjust(10) : setLen(sm + 10))}
                    aria-label="Add 10 minutes"
                  >
                    +10 min
                  </button>
                </div>
                {!mine && (
                  <div
                    className="glass flex max-w-full flex-wrap justify-center gap-0.5 !rounded-[1.25rem] !border-white/[0.14] p-1"
                    role="group"
                    aria-label="Session length"
                  >
                    {LENGTHS.map((m) => (
                      <button
                        key={m}
                        type="button"
                        aria-pressed={sm === m}
                        onClick={() => setLen(m)}
                        className="h-8 shrink-0 rounded-full px-3 text-xs font-medium tabular-nums text-muted transition hover:text-text aria-pressed:bg-white/[0.12] aria-pressed:text-text aria-pressed:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                      >
                        {m} min
                      </button>
                    ))}
                  </div>
                )}
                {mine && (
                  <div className="glass flex items-center gap-1 !rounded-full !border-white/[0.14] p-1 text-sm">
                    <button
                      type="button"
                      className="flex h-9 items-center gap-1.5 rounded-full px-4 font-medium text-accent transition hover:bg-white/[0.07]"
                      onClick={() => void app.finish(false)}
                    >
                      <Icon name="check" size={16} /> Finish &amp; log
                    </button>
                    <span className="h-4 w-px bg-white/10" aria-hidden="true" />
                    <button
                      type="button"
                      className="flex h-9 items-center gap-1.5 rounded-full px-4 text-muted transition hover:bg-white/[0.07] hover:text-[var(--urgent)]"
                      onClick={() =>
                        app.open({
                          kind: "confirm",
                          title: "Discard this session?",
                          body: "The time from this session won't be logged. Your earlier progress on the task stays.",
                          confirmLabel: "Discard session",
                          danger: true,
                          onConfirm: app.discard,
                        })
                      }
                    >
                      <Icon name="trash" size={15} /> Discard
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <aside className="relative isolate space-y-5">
          <GlassGlow />
          <ClimbPanel est={cl.est} sm={sm} n={cl.N} canEdit={!mine} onLen={setLen} />
          <Bucket current={t.id} onScene={setDragOver} />
        </aside>
      </div>
    </div>
  );
}

function Card({ title, body, tone, children }: { title: string; body: string; tone?: "ok"; children: React.ReactNode }) {
  return (
    <div className={`panel p-5 text-center ${tone === "ok" ? "!border-[var(--ok)]/40" : ""}`} role="status">
      <p className={`text-lg font-semibold ${tone === "ok" ? "text-[var(--ok)]" : ""}`}>{title}</p>
      <p className="hint mx-auto mt-1 max-w-md">{body}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">{children}</div>
    </div>
  );
}

function ClimbPanel({ est, sm, n, canEdit, onLen }: { est: number; sm: number; n: number; canEdit: boolean; onLen: (m: number) => void }) {
  const app = useApp();
  const row = (icon: "layers" | "target" | "rest" | "clock", label: string, value: React.ReactNode) => (
    <div className="flex h-11 items-center gap-3 border-b border-white/[0.06] last:border-0">
      <Icon name={icon} size={16} className="text-accent/80" />
      <span className="flex-1 text-sm text-muted">{label}</span>
      <span className="text-sm font-semibold tabular-nums">{value}</span>
    </div>
  );
  return (
    <section className="glass px-5 pb-2 pt-5" aria-labelledby="climb-h">
      <h3 id="climb-h" className="mb-1 text-base font-semibold">
        Your climb
      </h3>
      {row("target", "Goal", est ? (est < 120 ? `${est} min` : fmt(est)) : "Open-ended")}
      {row(
        "clock",
        "Per session",
        canEdit ? (
          <select
            className="rounded-lg bg-transparent text-right font-semibold"
            value={sm}
            onChange={(e) => onLen(Number(e.target.value))}
            aria-label="Minutes per session"
          >
            {[...new Set([...LENGTHS, sm])]
              .sort((a, b) => a - b)
              .map((m) => (
                <option key={m} value={m}>
                  {m} min
                </option>
              ))}
          </select>
        ) : (
          `${sm} min`
        ),
      )}
      {row(
        "rest",
        "Break",
        <select
          className="rounded-lg bg-transparent text-right font-semibold"
          value={app.settings.climbBreak}
          onChange={(e) => app.updateSettings({ climbBreak: Number(e.target.value) })}
          aria-label="Break between sessions"
        >
          {[0, 1, 2, 3, 5, 10, 15, 20, 30].map((m) => (
            <option key={m} value={m}>
              {m ? `${m} min` : "None"}
            </option>
          ))}
        </select>,
      )}
      {row("layers", "Sessions in total", est ? n : "–")}
    </section>
  );
}

/** Move id `from` so it lands at insertion index `to` (0..ids.length) of the original order. */
function moveId(ids: string[], from: string, to: number) {
  const fi = ids.indexOf(from);
  if (fi < 0) return ids;
  const out = ids.filter((id) => id !== from);
  out.splice(to > fi ? to - 1 : to, 0, from);
  return out;
}

function Bucket({ current, onScene }: { current: string; onScene: (over: boolean) => void }) {
  const app = useApp();
  const [all, setAll] = useState(false);
  // Today's order is the day plan rank (shared with Day view's Priority bucket); unranked tasks keep their place after it.
  const rank = app.state.dplan[app.today] ?? [];
  const pos = (id: string) => {
    const i = rank.indexOf(id);
    return i < 0 ? Infinity : i;
  };
  const today = [...todayBucket(app.world, app.oneThingId, current)].sort((a, b) => pos(a.t.id) - pos(b.t.id));
  const list = all
    ? bucketList(app.world, current).map((t) => ({
        t,
        k: "all" as const,
        b: undefined,
      }))
    : today;
  type Item = (typeof list)[number];
  const TAG = {
    sch: "",
    due: "Due today",
    over: "Overdue",
    one: "Your One Thing",
    all: "",
  };
  const canSort = !all && list.length > 1;
  const shown = list.slice(0, 40);
  const ids = shown.map((x) => x.t.id);
  const focus = (x: Item) =>
    app.startFocus({
      taskId: x.t.id,
      blockId: x.b?.id,
      min: x.b ? undefined : sugMin(app.world, x.t),
    });

  const {
    bindList,
    item: sortItem,
    ghost,
    lifted,
    keyMove,
  } = useSortable({
    ids,
    enabled: canSort,
    onMove(id, to) {
      const next = moveId(ids, id, to > ids.indexOf(id) ? to + 1 : to);
      app.setDayPlan(app.today, [...next, ...rank.filter((r) => !ids.includes(r))]);
    },
    zone: {
      selector: "[data-focus-drop]",
      onHover: onScene,
      onDrop: (id) => {
        const x = shown.find((s) => s.t.id === id);
        if (x) focus(x);
      },
    },
  });

  const row = (x: Item, i: number, ghost = false) => (
    <div className="flex items-center gap-2 py-2.5 pl-1.5 pr-2.5">
      {canSort ? (
        <button
          type="button"
          data-grip={ghost ? undefined : x.t.id}
          tabIndex={ghost ? -1 : undefined}
          aria-label={`Reorder ${x.t.title}. Use the up and down arrow keys.`}
          onKeyDown={(e) => {
            const to = e.key === "ArrowUp" ? i - 1 : e.key === "ArrowDown" ? i + 1 : null;
            if (to === null) return;
            e.preventDefault();
            keyMove(x.t.id, to);
          }}
          className={`grid h-8 w-5 shrink-0 cursor-grab touch-none place-items-center rounded transition-colors group-hover:text-muted focus-visible:text-text ${ghost ? "text-muted" : "text-muted/50"}`}
        >
          <Icon name="grip" size={14} />
        </button>
      ) : (
        <span className="w-1" aria-hidden="true" />
      )}
      <div className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{x.t.title}</span>
        <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
          <PrioTag t={x.t} />
          {x.k === "sch" && x.b
            ? `${timeOf(x.b.startAt)} – ${timeOf(x.b.endAt)}`
            : TAG[x.k] || (x.t.dueDate ? `Due ${dayShort(x.t.dueDate)}` : "Flexible")}
          <span className="tabular-nums opacity-80">
            {x.b ? Math.round((Date.parse(x.b.endAt) - Date.parse(x.b.startAt)) / 6e4) : sugMin(app.world, x.t)} min
          </span>
        </span>
      </div>
      <MiniPlay label={`Focus on ${x.t.title}`} onClick={() => focus(x)} ghost={ghost} />
    </div>
  );

  return (
    <section className="glass p-5" aria-labelledby="bucket-h">
      <h3 id="bucket-h" className="flex items-baseline gap-2 text-base font-semibold">
        {all ? "All tasks" : "Today's tasks"} <span className="text-sm font-normal tabular-nums text-muted">{list.length}</span>
      </h3>
      <p className="mb-4 mt-1 hidden text-sm text-muted lg:block">
        {canSort ? "Drag to reorder, or onto the mountain to focus." : "Drag a task onto the mountain, or press play."}
      </p>
      {list.length ? (
        <ul ref={bindList} className="-mx-1 max-h-[28rem] space-y-1.5 overflow-y-auto px-1 py-1">
          {shown.map((x, i) => (
            <li
              key={x.t.id}
              {...sortItem(i)}
              // "All tasks" can't be sorted, so it keeps the browser's drag for dropping on the mountain.
              draggable={!canSort}
              onDragStart={(e) => {
                e.dataTransfer.setData("text/focusy-task", x.t.id);
                e.dataTransfer.effectAllowed = "move";
              }}
              className={`group relative cursor-grab rounded-xl ${canSort ? "select-none" : ""} ${sortRow(lifted === i)} ${lifted < 0 ? "transition-colors" : ""}`}
            >
              {row(x, i)}
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">Nothing scheduled or due today.</p>
      )}
      {ghost((i) => row(shown[i], i, true))}
      {list.length > 40 && <p className="hint mt-2">+ {list.length - 40} more</p>}
      <button type="button" className="btn btn-quiet btn-sm mt-3 w-full" onClick={() => setAll(!all)}>
        {all ? "Back to today's tasks" : `Show all ${bucketList(app.world, current).length} tasks`}
      </button>
    </section>
  );
}
