"use client";

import { useId, useMemo, useState } from "react";
import type { BlockDTO } from "@/core/model";
import {
  FEAS_LABEL,
  type FeasState,
  dmin,
  dueText,
  feas,
  feasAll,
  fmt,
  ms,
  nowMs,
  openTasks,
  planFor,
  prioTier,
  progress,
  remaining,
  schedOf,
  sugMin,
  taskById,
  ymd,
} from "@/core/engine";
import { useApp } from "./app-context";
import { Picker } from "./picker";
import { leftMs } from "./session";
import { TaskForm } from "./task-form";
import { FeasTag, Icon, PrioTag, Progress, SevTag, Sheet, TIME_SLOTS, dayLong, dayMed, dayShort, progColor, timeOf, usePresence } from "./ui";

export function ModalHost() {
  const { modal: live } = useApp();
  // While leaving, the last dialog stays mounted for its exit animation (see .sheet-leave in globals.css).
  const { shown: modal, leaving } = usePresence(live);
  if (!modal) return null;
  return <div className={leaving ? "sheet-leave contents" : "contents"}>{body(modal)}</div>;
}

function body(modal: NonNullable<ReturnType<typeof useApp>["modal"]>) {
  switch (modal.kind) {
    case "task":
      return <TaskForm key={modal.id ?? "new"} id={modal.id} pre={modal.pre} />;
    case "picker":
      return <Picker />;
    case "detail":
      return <TaskDetail key={modal.id} id={modal.id} />;
    case "block":
      return <BlockForm key={modal.id ?? "new"} {...modal} />;
    case "review":
      return <ReviewPlan id={modal.id} />;
    case "feasibility":
      return <Feasibility />;
    case "prio":
      return <PrioForm key={modal.day} day={modal.day} />;
    case "log":
      return <LogForm {...modal} />;
    case "switch":
      return <SwitchSession {...modal} />;
    case "confirm":
      return <Confirm {...modal} />;
  }
}

/** In-app replacement for window.confirm. Cancel gets focus so Enter never destroys by accident. */
function Confirm({ title, body, confirmLabel, danger, onConfirm }: { title: string; body: string; confirmLabel: string; danger?: boolean; onConfirm: () => void | Promise<void> }) {
  const app = useApp();
  return (
    <Sheet
      title={title}
      onClose={app.close}
      size="sm"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={app.close} data-autofocus>
            Cancel
          </button>
          <button
            type="button"
            className={danger ? "btn btn-danger" : "btn btn-primary"}
            onClick={() => {
              app.close();
              void onConfirm();
            }}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm text-muted">{body}</p>
    </Sheet>
  );
}

const MODE_LABEL = { backlog: "Backlog only", flex: "When time allows", regular: "Schedule regularly" };

/* ---------- Task detail ---------- */

function TaskDetail({ id }: { id: string }) {
  const app = useApp();
  const t = taskById(app.world, id);
  if (!t) return null;
  const now = new Date();
  const f = feas(app.world, t, now);
  const r = remaining(t);
  const upcoming = app.state.blocks
    .filter((b) => b.taskId === t.id && b.status === "planned" && ms(b.endAt) > +now)
    .sort((a, b) => a.startAt.localeCompare(b.startAt));
  const mode = schedOf(t);
  const canPlan = mode === "regular" && (t.plan?.start || (t.estMin > 0 && t.dueDate));
  const done = t.status === "done";
  const p = progress(t);
  return (
    <Sheet
      title={t.title}
      onClose={app.close}
      footer={
        <>
          <button type="button" className="btn btn-danger sm:mr-auto" onClick={() => (app.close(), app.deleteTask(t.id))}>
            <Icon name="trash" size={18} /> Delete
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => app.open({ kind: "task", id: t.id })}>
            <Icon name="edit" size={18} /> Edit
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => (app.toggleDone(t.id), app.close())}>
            <Icon name="check" size={18} /> {done ? "Reopen" : "Mark done"}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <PrioTag t={t} long />
          <SevTag t={t} now={now} />
          {f && f.st !== "done" && <FeasTag st={f.st} />}
          <span>{t.dueDate ? `Due ${dayShort(t.dueDate)} · ${dueText(t, now)}` : "No deadline"}</span>
        </div>

        {t.estMin > 0 && (
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted">Progress</span>
              <b>
                {fmt(t.doneMin)} / {fmt(t.estMin)} ({Math.round(p * 100)}%)
              </b>
            </div>
            <Progress value={p} color={progColor(p)} />
            {r !== null && r > 0 && <p className="hint">{fmt(r)} remaining.</p>}
          </div>
        )}
        {t.estMin === 0 && t.doneMin > 0 && <p className="text-sm">{fmt(t.doneMin)} focused so far.</p>}
        {t.notes && <p className="whitespace-pre-wrap rounded-xl bg-accent-soft/50 p-3 text-sm">{t.notes}</p>}

        {!done && (
          <div className="grid gap-2 sm:grid-cols-2">
            <button type="button" className="btn btn-primary" onClick={() => app.startFocus({ taskId: t.id, min: sugMin(app.world, t) })}>
              <Icon name="play" size={16} filled /> Start focus
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                void app.setOneThing(app.today, t.id);
                app.close();
                app.toast(`“${t.title}” is your One Thing`);
              }}
              disabled={app.oneThingId === t.id}
            >
              <Icon name="target" size={18} /> {app.oneThingId === t.id ? "Today's One Thing" : "Set as One Thing"}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => app.open({ kind: "log", taskId: t.id })}>
              <Icon name="clock" size={18} /> Log work
            </button>
            {canPlan ? (
              <button type="button" className="btn btn-ghost" onClick={() => app.open({ kind: "review", id: t.id })}>
                <Icon name="cal" size={18} /> Review schedule
              </button>
            ) : (
              <button type="button" className="btn btn-ghost" onClick={() => app.open({ kind: "block", taskId: t.id, day: app.today })}>
                <Icon name="cal" size={18} /> Add a session
              </button>
            )}
          </div>
        )}

        <div className="rounded-2xl border border-line p-4 text-sm">
          <p className="eyebrow mb-1">Scheduling</p>
          <p>
            {MODE_LABEL[mode]}
            {t.plan?.stale && mode === "regular" && <span className="ml-2 tag" style={{ "--c": "var(--warn)" } as React.CSSProperties}>Plan needs review</span>}
          </p>
          {upcoming.length > 0 ? (
            <ul className="mt-3 divide-y divide-line">
              {upcoming.slice(0, 6).map((b) => (
                <li key={b.id} className="flex items-center gap-3 py-2">
                  <button type="button" className="flex-1 text-left hover:text-accent" onClick={() => app.open({ kind: "block", id: b.id })}>
                    {dayMed(ymd(new Date(b.startAt)))} · {timeOf(b.startAt)} – {timeOf(b.endAt)}
                  </button>
                  <span className="text-muted">{dmin(b)} min</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="hint mt-1">No upcoming sessions.</p>
          )}
        </div>
      </div>
    </Sheet>
  );
}

/* ---------- Block editor ---------- */

function BlockForm(props: { id?: string; day?: string; taskId?: string; startAt?: string; min?: number }) {
  const app = useApp();
  const fid = useId();
  const b = props.id ? app.state.blocks.find((x) => x.id === props.id) : undefined;
  const s0 = b ? new Date(b.startAt) : props.startAt ? new Date(props.startAt) : null;
  const round = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(Math.floor(d.getMinutes() / 15) * 15).padStart(2, "0")}`;
  const defStart = (() => {
    const n = new Date();
    n.setMinutes(Math.ceil(n.getMinutes() / 15) * 15, 0, 0);
    return props.day && props.day !== app.today ? "09:00" : round(n);
  })();
  const [type, setType] = useState<BlockDTO["type"]>(b?.type ?? (props.taskId ? "task" : "task"));
  const [taskId, setTaskId] = useState(b?.taskId ?? props.taskId ?? "");
  const [title, setTitle] = useState(b?.title ?? "");
  const [day, setDay] = useState(s0 ? ymd(s0) : (props.day ?? app.today));
  const [start, setStart] = useState(s0 ? round(s0) : defStart);
  const [dur, setDur] = useState(String(b ? dmin(b) : (props.min ?? 30)));
  const [locked, setLocked] = useState(b?.locked ?? false);
  const [err, setErr] = useState<string | null>(null);
  const tasks = openTasks(app.world);
  const t = taskById(app.world, b?.taskId);

  async function save() {
    const minutes = Math.round(Number(dur));
    if (!(minutes >= 5 && minutes <= 720)) return setErr("Choose a length between 5 minutes and 12 hours.");
    if (type === "task" && !taskId) return setErr("Choose the task for this session.");
    if (type !== "task" && !title.trim()) return setErr(type === "shift" ? "Name the commitment (for example Work or Class)." : "Name the break.");
    const [h, m] = start.split(":").map(Number);
    const [y, mo, d] = day.split("-").map(Number);
    const st = new Date(y, mo - 1, d, h, m);
    const body = {
      type,
      taskId: type === "task" ? taskId : null,
      title: type === "task" ? "" : title.trim(),
      startAt: st.toISOString(),
      endAt: new Date(+st + minutes * 6e4).toISOString(),
      locked,
    };
    const ok = b
      ? await app.changeBlocks({ update: [{ id: b.id, ...body, ...(b.status === "missed" && +st > nowMs() ? { status: "planned" as const } : {}) }] }, "Block saved")
      : await app.changeBlocks({ create: [{ ...body, origin: "manual" }] }, "Block added");
    if (ok) app.close();
  }

  return (
    <Sheet
      title={b ? "Edit block" : "Add block"}
      onClose={app.close}
      size="md"
      footer={
        <>
          {b && (
            <button
              type="button"
              className="btn btn-danger sm:mr-auto"
              onClick={() => {
                app.close();
                const copy = b;
                void app.changeBlocks({ delete: [b.id] }, "Block removed", () =>
                  void app.changeBlocks({
                    create: [{ type: copy.type, taskId: copy.taskId, title: copy.title, startAt: copy.startAt, endAt: copy.endAt, origin: copy.origin, locked: copy.locked, status: copy.status }],
                  }),
                );
              }}
            >
              <Icon name="trash" size={18} /> Remove
            </button>
          )}
          <button type="button" className="btn btn-ghost" onClick={app.close}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={save} disabled={app.saving}>
            Save
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {b?.status === "done" && t && (
          <p className="rounded-xl bg-[var(--ok)]/10 px-3 py-2 text-sm text-[var(--ok)]">
            ✓ Completed · {b.workedMin ?? dmin(b)} min logged on {t.title}
          </p>
        )}
        {b?.status === "missed" && <p className="rounded-xl bg-[var(--bad)]/10 px-3 py-2 text-sm text-[var(--bad)]">This session was missed. Move it to a later time to plan it again.</p>}
        <div role="radiogroup" aria-label="Block type" className="grid grid-cols-3 gap-2">
          {(
            [
              ["task", "Task session"],
              ["shift", "Commitment"],
              ["break", "Break"],
            ] as const
          ).map(([v, l]) => (
            <button key={v} type="button" role="radio" aria-checked={type === v} onClick={() => setType(v)} className={`btn btn-sm ${type === v ? "btn-primary" : "btn-ghost"}`}>
              {l}
            </button>
          ))}
        </div>
        {type === "task" ? (
          <div>
            <label className="label" htmlFor={`${fid}-t`}>
              Task
            </label>
            <select id={`${fid}-t`} className="field" value={taskId} onChange={(e) => setTaskId(e.target.value)}>
              <option value="">Choose a task…</option>
              {tasks.concat(t && !tasks.includes(t) ? [t] : []).map((x) => (
                <option key={x.id} value={x.id}>
                  {x.title}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div>
            <label className="label" htmlFor={`${fid}-n`}>
              Name
            </label>
            <input id={`${fid}-n`} className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={type === "shift" ? "Work, class, commute…" : "Lunch, walk…"} />
            {type === "shift" && <p className="hint mt-1.5">Fixed commitments block time. Focusy never plans sessions on top of them.</p>}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="col-span-2 sm:col-span-1">
            <label className="label" htmlFor={`${fid}-d`}>
              Day
            </label>
            <input id={`${fid}-d`} type="date" className="field" value={day} onChange={(e) => setDay(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor={`${fid}-s`}>
              Start
            </label>
            <select id={`${fid}-s`} className="field" value={start} onChange={(e) => setStart(e.target.value)}>
              {TIME_SLOTS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor={`${fid}-l`}>
              Minutes
            </label>
            <input id={`${fid}-l`} type="number" inputMode="numeric" min={5} max={720} step={5} className="field" value={dur} onChange={(e) => setDur(e.target.value)} />
          </div>
        </div>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-0.5 size-5 accent-[var(--primary)]" checked={locked} onChange={(e) => setLocked(e.target.checked)} />
          Lock this block so planning never moves it
        </label>
        {b?.type === "task" && b.status === "planned" && t && (
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => app.startFocus({ taskId: t.id, blockId: b.id })}>
              <Icon name="play" size={14} filled /> Start focus
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => app.open({ kind: "log", taskId: t.id, blockId: b.id, min: dmin(b) })}>
              Log as done
            </button>
          </div>
        )}
        {err && (
          <p role="alert" className="text-sm text-[var(--bad)]">
            {err}
          </p>
        )}
      </div>
    </Sheet>
  );
}

/* ---------- Review a suggested plan ---------- */

function ReviewPlan({ id }: { id: string }) {
  const app = useApp();
  const t = taskById(app.world, id);
  const c = useMemo(() => (t ? planFor(app.world, t) : null), [app.world, t]);
  if (!t || !c) return null;
  async function approve() {
    const ok = await app.changeBlocks(
      {
        delete: c!.drop.map((b) => b.id),
        create: c!.picks.map((x) => ({ taskId: t!.id, type: "task" as const, startAt: x.startAt.toISOString(), endAt: x.endAt.toISOString(), origin: "auto" as const })),
      },
      `${c!.picks.length} session${c!.picks.length === 1 ? "" : "s"} scheduled`,
    );
    if (ok && t!.plan?.stale) await app.updateTask(t!.id, { plan: { ...t!.plan, stale: false } });
    if (ok) app.close();
  }
  const risk = c.atRisk ? c.reasons.find((r) => /Even at|passed/.test(r)) : null;
  return (
    <Sheet
      title="Review schedule"
      description={t.title}
      onClose={app.close}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={app.close}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={approve} disabled={app.saving || (!c.picks.length && !c.drop.length)}>
            Approve &amp; schedule
          </button>
        </>
      }
    >
      <div className="space-y-4 text-sm">
        <p className="text-muted">
          {c.keep.length > 0 && `Your ${c.keep.length} manual session(s) stay exactly as they are. `}
          {c.drop.length > 0 && `This replaces ${c.drop.length} upcoming auto-planned session(s). `}
          Completed and missed sessions stay in your history. Nothing changes until you approve.
        </p>
        {risk && <p className="rounded-xl border border-[var(--warn)]/40 bg-[var(--warn)]/10 p-3 text-[var(--warn)]">{risk}</p>}
        <ul className="space-y-1 text-muted">
          {c.reasons.map((r) => (
            <li key={r}>· {r}</li>
          ))}
        </ul>
        <div>
          <p className="eyebrow mb-2">
            {c.picks.length} new session{c.picks.length === 1 ? "" : "s"}
          </p>
          {c.picks.length ? (
            <ul className="divide-y divide-line rounded-2xl border border-line">
              {c.picks.map((x) => (
                <li key={+x.startAt} className="flex items-center gap-3 px-4 py-2.5">
                  <span className="flex-1">{dayMed(ymd(x.startAt))}</span>
                  <span className="text-muted">
                    {timeOf(x.startAt)} – {timeOf(x.endAt)}
                  </span>
                  <b className="w-14 text-right">{Math.round((+x.endAt - +x.startAt) / 6e4)} min</b>
                </li>
              ))}
            </ul>
          ) : (
            <p className="hint">No new sessions needed.</p>
          )}
        </div>
      </div>
    </Sheet>
  );
}

/* ---------- Deadline feasibility ---------- */

const ORDER: Record<FeasState, number> = { no: 0, risk: 1, on: 2, done: 3 };

function Feasibility() {
  const app = useApp();
  const L = feasAll(app.world)
    .filter((x) => x.st !== "done")
    .sort((a, b) => ORDER[a.st] - ORDER[b.st] || a.t.dueDate!.localeCompare(b.t.dueDate!));
  const bad = L.filter((x) => x.st !== "on");
  const shown = bad.length ? bad : L.slice(0, 6);
  return (
    <Sheet
      title="Deadline feasibility"
      description={bad.length ? `${bad.length} deadline${bad.length > 1 ? "s need" : " needs"} attention. Planned time is not the same as finished work.` : "Every remaining workload fits in your schedule."}
      onClose={app.close}
      footer={
        <button type="button" className="btn btn-ghost" onClick={app.close}>
          Close
        </button>
      }
    >
      {shown.length === 0 ? (
        <p className="hint">Add an estimate and a deadline to a task to track whether it fits.</p>
      ) : (
        <div className="space-y-3">
          {shown.map((x) => {
            const fix =
              x.st === "no"
                ? `Needs ${fmt(x.short || x.uns)} more room. Try a later finish time, more workdays, or move the deadline.`
                : x.st === "risk"
                  ? x.uns > 0
                    ? `${fmt(x.uns)} isn't scheduled yet. It still fits if you review the plan.`
                    : "Everything is scheduled, but the last session is right at the deadline. Starting earlier adds a buffer."
                  : "On track.";
            return (
              <article key={x.t.id} className="rounded-2xl border border-line p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <PrioTag t={x.t} />
                  <b className="min-w-0 flex-1 truncate">{x.t.title}</b>
                  <FeasTag st={x.st} />
                </div>
                <p className="mt-2 text-xs text-muted">
                  Due {dayShort(x.t.dueDate!)} · {fmt(x.rem)} remaining of {fmt(x.est)} · {fmt(x.sch)} scheduled · <b className="text-text">{fmt(x.uns)} unscheduled</b>
                </p>
                <p className="hint mt-1">{fix}</p>
                {x.st !== "on" && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => app.open({ kind: "review", id: x.t.id })}>
                      Review suggested fix
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => app.open({ kind: "task", id: x.t.id })}>
                      Edit plan
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
      <p className="hint mt-4">{FEAS_LABEL.on}: everything fits. {FEAS_LABEL.risk}: unscheduled work still fits, or no buffer. {FEAS_LABEL.no}: not enough time before the deadline.</p>
    </Sheet>
  );
}

/* ---------- One Thing for a day ---------- */

function PrioForm({ day }: { day: string }) {
  const app = useApp();
  const fid = useId();
  const p = app.state.prio[day];
  const cand = openTasks(app.world);
  const cur = taskById(app.world, p?.taskId);
  const list = cur && !cand.includes(cur) ? [cur, ...cand] : cand;
  const [taskId, setTaskId] = useState(p?.taskId ?? "");
  const [newTitle, setNewTitle] = useState("");
  const [purpose, setPurpose] = useState(p?.purpose ?? "");
  const [start, setStart] = useState(p?.start ?? "");
  const [end, setEnd] = useState(p?.end ?? "");
  const [status, setStatus] = useState(p?.status ?? "ns");
  const [err, setErr] = useState<string | null>(null);

  async function save() {
    if (start && end && end <= start) return setErr("The focus end must be after its start.");
    let id = taskId;
    if (!id) {
      if (!newTitle.trim()) return setErr("Choose a task or type a new one.");
      const t = await app.createTask({ title: newTitle.trim(), scheduledDate: day });
      if (!t) return;
      id = t.id;
    }
    await app.setOneThing(day, id, { purpose, start, end, status });
    app.close();
  }

  return (
    <Sheet
      title={`One Thing · ${dayLong(day)}`}
      onClose={app.close}
      size="md"
      footer={
        <>
          {p && (
            <button type="button" className="btn btn-danger sm:mr-auto" onClick={() => (void app.clearOneThing(day), app.close())}>
              Clear
            </button>
          )}
          <button type="button" className="btn btn-ghost" onClick={app.close}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={save} disabled={app.saving}>
            Save
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="label" htmlFor={`${fid}-t`}>
            Task
          </label>
          <select id={`${fid}-t`} className="field" value={taskId} onChange={(e) => setTaskId(e.target.value)}>
            <option value="">New task (type below)</option>
            {list.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
          {!taskId && <input className="field mt-2" placeholder="New task title" aria-label="New task title" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />}
        </div>
        <div>
          <label className="label" htmlFor={`${fid}-w`}>
            Purpose · why it matters
          </label>
          <textarea id={`${fid}-w`} className="field" rows={2} value={purpose} onChange={(e) => setPurpose(e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor={`${fid}-a`}>
              Focus start <span className="font-normal">(optional)</span>
            </label>
            <select id={`${fid}-a`} className="field" value={start} onChange={(e) => setStart(e.target.value)}>
              <option value="">Not set</option>
              {TIME_SLOTS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor={`${fid}-b`}>
              Focus end <span className="font-normal">(optional)</span>
            </label>
            <select id={`${fid}-b`} className="field" value={end} onChange={(e) => setEnd(e.target.value)}>
              <option value="">Not set</option>
              {TIME_SLOTS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="label" htmlFor={`${fid}-s`}>
            Status
          </label>
          <select id={`${fid}-s`} className="field" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
            <option value="ns">Not started</option>
            <option value="ip">In progress</option>
            <option value="dn">Done</option>
          </select>
        </div>
        <p className="hint">A 4-hour protected block is a suggestion, not a rule.</p>
        {err && (
          <p role="alert" className="text-sm text-[var(--bad)]">
            {err}
          </p>
        )}
      </div>
    </Sheet>
  );
}

/* ---------- Log work ---------- */

function LogForm({ taskId, blockId, min }: { taskId: string; blockId?: string; min?: number }) {
  const app = useApp();
  const fid = useId();
  const t = taskById(app.world, taskId);
  const [v, setV] = useState(String(min ?? 30));
  if (!t) return null;
  const n = Math.round(Number(v));
  return (
    <Sheet
      title="Log work"
      description={t.title}
      onClose={app.close}
      size="sm"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={app.close}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!(n >= 1 && n <= 1440)}
            onClick={() => {
              app.close();
              void app.logWork(t.id, n, blockId);
            }}
          >
            Save
          </button>
        </>
      }
    >
      <label className="label" htmlFor={`${fid}-m`}>
        Minutes actually worked
      </label>
      <input id={`${fid}-m`} type="number" inputMode="numeric" className="field" min={1} max={1440} step={5} value={v} onChange={(e) => setV(e.target.value)} data-autofocus />
      <div className="mt-3 flex flex-wrap gap-2">
        {[15, 25, 30, 45, 60, 90].map((x) => (
          <button key={x} type="button" className="chip" aria-pressed={n === x} onClick={() => setV(String(x))}>
            {x} min
          </button>
        ))}
      </div>
    </Sheet>
  );
}

/* ---------- Only one focus session at a time ---------- */

function SwitchSession({ taskId, blockId, min }: { taskId: string; blockId?: string; min?: number }) {
  const app = useApp();
  const z = app.session.session;
  const next = taskById(app.world, taskId);
  if (!z || !next) return null;
  const left = Math.round(leftMs(z) / 6e4);
  return (
    <Sheet
      title="Focus session in progress"
      onClose={app.close}
      size="sm"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={() => (app.close(), app.goFocus("one"))}>
            Resume it
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={async () => {
              app.close();
              await app.finish(false);
              app.startFocus({ taskId, blockId, min });
            }}
          >
            End it &amp; start
          </button>
        </>
      }
    >
      <p className="text-sm">
        <b>{z.title}</b> is running ({left} min left). Only one session can run at a time.
      </p>
      <p className="hint mt-2">
        Ending it logs the minutes you already focused, then starts <b className="text-text">{next.title}</b>
        {prioTier(next) === 0 ? " (P1)" : ""}.
      </p>
    </Sheet>
  );
}
