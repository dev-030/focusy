"use client";

import { useId, useMemo, useState, type FormEvent } from "react";
import type { ScheduleMode, TaskDTO, TaskPlan } from "@/core/model";
import {
  ANY_START,
  DAY_NAMES,
  DEF_SESS,
  FLEX_FROM,
  FLEX_SESS,
  HABIT_DAYS,
  PRIO_LONG,
  PRIO_NAMES,
  SESS_CHOICES,
  fmt,
  hmN,
  planCalc,
  planHabit,
  prioTier,
  schedOf,
  ymd,
} from "@/core/engine";
import { useApp } from "./app-context";
import { Icon, P_COLORS, Sheet, TIME_SLOTS, dayMed, timeOf } from "./ui";

const MODES: Array<[ScheduleMode, string, string]> = [
  ["backlog", "Backlog only", "Save it. Nothing is added to your calendar."],
  ["flex", "When time allows", "Suggested only in free time left after important work."],
  ["regular", "Schedule regularly", "Reserve sessions on the days you choose."],
];

type Tri = "" | "yes" | "no";
const toTri = (v: boolean | null | undefined): Tri => (v === true ? "yes" : v === false ? "no" : "");
const fromTri = (v: Tri) => (v === "yes" ? true : v === "no" ? false : null);
const num = (v: string) => Math.max(0, Math.floor(Number(v) || 0));

export function TaskForm({ id, pre }: { id?: string; pre?: Partial<TaskDTO> & { sched?: ScheduleMode } }) {
  const app = useApp();
  const fid = useId();
  const task = id ? app.state.tasks.find((t) => t.id === id) : undefined;
  const base = task ?? ({ title: "", notes: "", important: null, urgent: null, dueDate: null, scheduledDate: null, estMin: 0, doneMin: 0, plan: null, ...pre } as Partial<TaskDTO>);
  const p = base.plan ?? null;

  const [title, setTitle] = useState(base.title ?? "");
  const [due, setDue] = useState(base.dueDate ?? "");
  const [estH, setEstH] = useState(base.estMin ? String(Math.floor(base.estMin / 60) || "") : "");
  const [estM, setEstM] = useState(base.estMin ? String(base.estMin % 60 || "") : "");
  const [notes, setNotes] = useState(base.notes ?? "");
  const [imp, setImp] = useState<Tri>(toTri(base.important));
  const [urg, setUrg] = useState<Tri>(toTri(base.urgent));
  const [mode, setMode] = useState<ScheduleMode>(task ? schedOf(task) : (pre?.sched ?? "backlog"));
  const [from, setFrom] = useState(p?.from ?? "");
  const [days, setDays] = useState<number[]>(p?.days ?? []);
  const [start, setStart] = useState(p?.start ?? "");
  const initLen = p?.sessionMin ?? 0;
  const [lenSel, setLenSel] = useState(initLen ? (SESS_CHOICES.includes(initLen) ? String(initLen) : "custom") : "");
  const [lenCustom, setLenCustom] = useState(initLen && !SESS_CHOICES.includes(initLen) ? String(initLen) : "");
  const [perDay, setPerDay] = useState(String(p?.perDay ?? 1));
  const [until, setUntil] = useState(p?.until ?? "");
  const [skipOv, setSkipOv] = useState(p?.skipOv ?? true);
  const [sched, setSched] = useState(base.scheduledDate ?? "");
  const [doneH, setDoneH] = useState(base.doneMin ? String(Math.floor(base.doneMin / 60) || "") : "");
  const [doneM, setDoneM] = useState(base.doneMin ? String(base.doneMin % 60 || "") : "");
  const [error, setError] = useState<string | null>(null);

  const est = num(estH) * 60 + num(estM);
  const doneMin = num(doneH) * 60 + num(doneM);
  const len = lenSel === "custom" ? num(lenCustom) : num(lenSel);
  const important = fromTri(imp);
  const urgent = fromTri(urg);

  /** Builds the plan from the form; mirrors the prototype's readPlan(). */
  const plan = useMemo((): { plan: TaskPlan | null } | { err: string } => {
    if (mode === "backlog" && !est && !doneMin && !task?.plan) return { plan: null };
    if (from && due && from > due) return { err: "Start planning from must be on or before the deadline." };
    if (mode !== "backlog") {
      if ((lenSel === "custom" || len) && !(len >= 3 && len <= 480)) return { err: "Enter a session length between 3 and 480 minutes." };
      const eff = len || (mode === "flex" ? FLEX_SESS : DEF_SESS);
      if (until && start && hmN(until) <= hmN(start)) return { err: "Latest finish time must be later than the preferred start time." };
      if (until && hmN(until) < hmN(start || (mode === "flex" ? FLEX_FROM : ANY_START)) + eff)
        return { err: `A ${eff}-minute session can't finish by that time. Choose a later finish time or a shorter session.` };
    }
    return {
      plan: {
        sched: mode,
        from,
        days: mode === "backlog" ? [] : days,
        start: mode === "regular" ? start : "",
        sessionMin: mode === "backlog" ? 0 : len,
        perDay: mode === "regular" ? Math.max(1, Number(perDay) || 1) : 1,
        until: mode === "backlog" ? "" : until,
        skipOv,
        stale: task?.plan?.stale ?? false,
      },
    };
  }, [mode, est, doneMin, task, from, due, lenSel, len, until, start, days, perDay, skipOv]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return setError("Give the task a name.");
    if ("err" in plan) return setError(plan.err);
    setError(null);
    const input = {
      title: title.trim(),
      notes,
      dueDate: due || null,
      scheduledDate: sched || null,
      estMin: est,
      doneMin,
      important,
      urgent,
      plan: plan.plan,
    };
    if (task) {
      const ok = await app.updateTask(task.id, input, "Task saved");
      if (ok) app.close();
    } else {
      const t = await app.createTask(input);
      if (t) {
        app.close();
        app.toast(`Added “${t.title}”`);
      }
    }
  }

  function clearAll() {
    setTitle("");
    setDue("");
    setEstH("");
    setEstM("");
    setNotes("");
    setImp("");
    setUrg("");
    setMode("backlog");
    setFrom("");
    setDays([]);
    setStart("");
    setLenSel("");
    setLenCustom("");
    setPerDay("1");
    setUntil("");
    setSkipOv(true);
    setSched("");
    setDoneH("");
    setDoneM("");
    setError(null);
  }

  const tier = important === null || urgent === null ? null : prioTier({ important, urgent });

  return (
    <Sheet
      title={task ? "Edit task" : "New task"}
      onClose={app.close}
      size="lg"
      footer={
        <>
          {task && (
            <button
              type="button"
              className="btn btn-danger sm:mr-auto"
              onClick={() => {
                app.close();
                app.deleteTask(task.id);
              }}
            >
              <Icon name="trash" size={18} /> Delete
            </button>
          )}
          <button type="button" className="btn btn-ghost" onClick={app.close}>
            Cancel
          </button>
          <button type="submit" form={`${fid}-f`} className="btn btn-primary" disabled={app.saving}>
            {app.saving ? "Saving…" : "Save"}
          </button>
        </>
      }
    >
      <form id={`${fid}-f`} onSubmit={submit} className="space-y-7" noValidate>
        <Section n={1} title="Essentials">
          <div>
            <label className="label" htmlFor={`${fid}-t`}>
              Task
            </label>
            <input
              id={`${fid}-t`}
              className="field"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What needs doing?"
              maxLength={200}
              data-autofocus
              required
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor={`${fid}-d`}>
                Deadline <Opt />
              </label>
              <input id={`${fid}-d`} type="date" className="field" value={due} onChange={(e) => setDue(e.target.value)} />
            </div>
            <fieldset>
              <legend className="label">
                Estimated work <Opt />
              </legend>
              <div className="grid grid-cols-2 gap-2">
                <NumField label="Hours" value={estH} onChange={setEstH} suffix="h" />
                <NumField label="Minutes" value={estM} onChange={setEstM} suffix="min" max={59} step={5} />
              </div>
            </fieldset>
          </div>
          <p className="hint -mt-2">Skip the estimate if this task doesn&rsquo;t need workload planning.</p>
          <div>
            <label className="label" htmlFor={`${fid}-n`}>
              Notes <Opt />
            </label>
            <textarea id={`${fid}-n`} className="field" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </Section>

        <Section n={2} title="Priority">
          <div className="grid gap-4 sm:grid-cols-2">
            <TriSelect id={`${fid}-i`} label="Important?" value={imp} onChange={setImp} />
            <TriSelect id={`${fid}-u`} label="Urgent?" value={urg} onChange={setUrg} />
          </div>
          <p className="flex flex-wrap items-center gap-2 text-sm" aria-live="polite">
            {tier === null ? (
              <>
                <span className="tag">Unsorted</span>
                <span className="text-muted">Answer both questions to set P1–P4.</span>
              </>
            ) : (
              <>
                <span className="tag" style={{ "--c": P_COLORS[tier] } as React.CSSProperties}>
                  P{tier + 1}
                </span>
                <span>
                  {PRIO_NAMES[tier]} · <span className="text-muted">{PRIO_LONG[tier]}</span>
                </span>
              </>
            )}
          </p>
        </Section>

        <Section n={3} title="Scheduling" optional>
          <div role="radiogroup" aria-label="Scheduling mode" className="grid gap-2 sm:grid-cols-3">
            {MODES.map(([v, l, d]) => (
              <label
                key={v}
                className={`flex cursor-pointer gap-3 rounded-2xl border p-3.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent sm:flex-col sm:gap-1.5 ${
                  mode === v ? "border-accent bg-accent-soft" : "border-line hover:border-line-strong"
                }`}
              >
                <input type="radio" name={`${fid}-sm`} value={v} checked={mode === v} onChange={() => setMode(v)} className="sr-only" />
                <span aria-hidden="true" className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2 sm:hidden ${mode === v ? "border-accent" : "border-line-strong"}`}>
                  {mode === v && <span className="size-2.5 rounded-full bg-accent" />}
                </span>
                <span>
                  <span className="block text-sm font-semibold">{l}</span>
                  <span className="hint block">{d}</span>
                </span>
              </label>
            ))}
          </div>

          {mode !== "backlog" && (
            <div className="space-y-4 rounded-2xl border border-line p-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor={`${fid}-f`}>
                    Start planning from <Opt />
                  </label>
                  <input id={`${fid}-f`} type="date" className="field" value={from} onChange={(e) => setFrom(e.target.value)} />
                </div>
                {mode === "regular" && (
                  <div>
                    <label className="label" htmlFor={`${fid}-s`}>
                      Preferred start time
                    </label>
                    <select id={`${fid}-s`} className="field" value={start} onChange={(e) => setStart(e.target.value)}>
                      <option value="">Any suitable time</option>
                      {TIME_SLOTS.map(([v, l]) => (
                        <option key={v} value={v}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <fieldset>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <legend className="label !mb-0">
                    Preferred workdays <Opt />
                  </legend>
                  <span className="flex gap-1">
                    <button type="button" className="btn btn-quiet btn-sm" onClick={() => setDays([0, 1, 2, 3, 4, 5, 6])}>
                      All
                    </button>
                    <button type="button" className="btn btn-quiet btn-sm" onClick={() => setDays([])}>
                      Clear
                    </button>
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                    const on = days.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setDays(on ? days.filter((x) => x !== d) : [...days, d])}
                        className={`min-h-11 rounded-xl border text-xs font-semibold sm:text-sm ${on ? "border-accent bg-accent-soft text-text" : "border-line text-muted"}`}
                      >
                        {DAY_NAMES[d]}
                      </button>
                    );
                  })}
                </div>
                <p className="hint mt-1.5">None selected means any day.</p>
              </fieldset>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor={`${fid}-l`}>
                    Session length
                  </label>
                  <select id={`${fid}-l`} className="field" value={lenSel} onChange={(e) => setLenSel(e.target.value)}>
                    <option value="">Not set ({mode === "flex" ? FLEX_SESS : DEF_SESS} min)</option>
                    {SESS_CHOICES.map((x) => (
                      <option key={x} value={x}>
                        {x} min
                      </option>
                    ))}
                    <option value="custom">Custom…</option>
                  </select>
                  {lenSel === "custom" && (
                    <input
                      type="number"
                      className="field mt-2"
                      min={3}
                      max={480}
                      inputMode="numeric"
                      placeholder="Minutes (3–480)"
                      aria-label="Custom session minutes"
                      value={lenCustom}
                      onChange={(e) => setLenCustom(e.target.value)}
                    />
                  )}
                </div>
                {mode === "regular" ? (
                  <div>
                    <label className="label" htmlFor={`${fid}-pd`}>
                      Sessions per day
                    </label>
                    <select id={`${fid}-pd`} className="field" value={perDay} onChange={(e) => setPerDay(e.target.value)}>
                      {[1, 2, 3].map((x) => (
                        <option key={x} value={x}>
                          {x}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div />
                )}
              </div>

              <div>
                <label className="label" htmlFor={`${fid}-u`}>
                  Latest finish time <Opt />
                </label>
                <select id={`${fid}-u`} className="field" value={until} onChange={(e) => setUntil(e.target.value)}>
                  <option value="">11:00 PM (default)</option>
                  {TIME_SLOTS.filter(([v]) => v >= "07:00").map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
                <p className="hint mt-1.5">The latest a session may end. Nothing is ever scheduled past it.</p>
              </div>

              <label className="flex items-start gap-3 text-sm">
                <input type="checkbox" className="mt-0.5 size-5 accent-[var(--primary)]" checked={skipOv} onChange={(e) => setSkipOv(e.target.checked)} />
                Never overlap another block: leave a day empty if it has no free time
              </label>
            </div>
          )}

          <PlanPreview
            taskId={task?.id}
            mode={mode}
            due={due}
            est={est}
            done={doneMin}
            important={important}
            urgent={urgent}
            plan={"plan" in plan ? plan.plan : null}
            err={"err" in plan ? plan.err : null}
          />
        </Section>

        <details className="group rounded-2xl border border-line">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-sm font-semibold">
            More options
            <Icon name="chev" size={18} className="transition-transform group-open:rotate-90" />
          </summary>
          <div className="grid gap-4 px-4 pb-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor={`${fid}-sd`}>
                Scheduled day
              </label>
              <input id={`${fid}-sd`} type="date" className="field" value={sched} onChange={(e) => setSched(e.target.value)} />
            </div>
            <fieldset>
              <legend className="label">Work done so far</legend>
              <div className="grid grid-cols-2 gap-2">
                <NumField label="Hours done" value={doneH} onChange={setDoneH} suffix="h" />
                <NumField label="Minutes done" value={doneM} onChange={setDoneM} suffix="min" max={59} step={5} />
              </div>
            </fieldset>
          </div>
        </details>

        {error && (
          <p role="alert" className="rounded-xl border border-[var(--bad)]/40 bg-[var(--bad)]/10 px-4 py-3 text-sm text-[var(--bad)]">
            {error}
          </p>
        )}
        <button type="button" className="btn btn-quiet btn-sm" onClick={clearAll}>
          Clear all fields
        </button>
      </form>
    </Sheet>
  );
}

function PlanPreview(props: {
  taskId?: string;
  mode: ScheduleMode;
  due: string;
  est: number;
  done: number;
  important: boolean | null;
  urgent: boolean | null;
  plan: TaskPlan | null;
  err: string | null;
}) {
  const app = useApp();
  const { mode, due, est, done, plan, err } = props;
  const box = (children: React.ReactNode) => (
    <div className="space-y-2 rounded-2xl bg-accent-soft/60 p-4 text-sm leading-relaxed" aria-live="polite">
      {children}
    </div>
  );
  if (err) return box(<p className="text-[var(--warn)]">{err}</p>);
  if (mode === "backlog") return box(<p className="text-muted">Saved to your backlog. Focusy adds nothing to your calendar, and you can still focus on it any time.</p>);
  if (mode === "flex")
    return box(
      <p>
        Focusy may suggest a <b>{fmt(plan?.sessionMin || FLEX_SESS)}</b> session on Today when real free time remains after fixed commitments,
        rest and higher-priority work. It never moves other sessions.
      </p>,
    );
  const pseudo: TaskDTO = {
    id: props.taskId ?? "__new",
    title: "",
    notes: "",
    status: "open",
    important: props.important,
    urgent: props.urgent,
    dueDate: due || null,
    scheduledDate: null,
    estMin: est,
    doneMin: done,
    plan,
    completedAt: null,
    createdAt: "",
    updatedAt: "",
  };
  const now = new Date();
  const note = <p className="text-muted">Nothing is added to your calendar automatically. You choose when, from Focus → Day, or approve a suggested plan.</p>;
  if (!plan?.start && !(est > 0 && due))
    return box(
      <>
        {note}
        <p>
          No start time chosen, so the sessions this task needs wait in the <b>priority bucket</b> on Focus → Day, and you decide when to do them.
        </p>
      </>,
    );
  const c = est > 0 && due ? planCalc(pseudo, app.world.blocks, now) : planHabit(app.world, pseudo, now);
  if (!c) return null;
  const head = c.habit
    ? c.picks.length
      ? `${c.picks.length} session${c.picks.length > 1 ? "s" : ""} would fit over the next ${HABIT_DAYS} days`
      : "No free sessions fit right now"
    : c.atRisk
      ? "This deadline is at risk with these settings"
      : c.rem === 0
        ? "Workload complete"
        : `About ${fmt(c.perDayNeed)} a day · ${c.picks.length} session${c.picks.length === 1 ? "" : "s"}`;
  return box(
    <>
      {note}
      <p className={`font-semibold ${c.atRisk ? "text-[var(--warn)]" : ""}`}>{head}</p>
      <ul className="space-y-1 text-muted">
        {c.reasons.slice(c.habit ? 0 : 2).map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
      {c.picks.length > 0 && (
        <ul className="divide-y divide-line rounded-xl border border-line bg-bg-raised/60">
          {c.picks.slice(0, 5).map((x) => (
            <li key={+x.startAt} className="flex items-center gap-3 px-3 py-2 text-xs sm:text-sm">
              <span className="flex-1">{dayMed(ymd(x.startAt))}</span>
              <span className="text-muted">
                {timeOf(x.startAt)} – {timeOf(x.endAt)}
              </span>
              <b>{fmt(Math.round((+x.endAt - +x.startAt) / 6e4))}</b>
            </li>
          ))}
          {c.picks.length > 5 && <li className="px-3 py-2 text-xs text-muted">+ {c.picks.length - 5} more</li>}
        </ul>
      )}
    </>,
  );
}

function Section({ n, title, optional, children }: { n: number; title: string; optional?: boolean; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <span className="grid size-6 place-items-center rounded-full bg-accent-soft text-xs text-accent">{n}</span>
        {title}
        {optional && <Opt />}
      </h3>
      {children}
    </section>
  );
}

const Opt = () => <span className="ml-1 text-xs font-normal text-muted">optional</span>;

function NumField({ label, value, onChange, suffix, max, step }: { label: string; value: string; onChange: (v: string) => void; suffix: string; max?: number; step?: number }) {
  return (
    <div className="relative">
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={max}
        step={step}
        aria-label={label}
        className="field pr-12"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted">{suffix}</span>
    </div>
  );
}

function TriSelect({ id, label, value, onChange }: { id: string; label: string; value: Tri; onChange: (v: Tri) => void }) {
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <select id={id} className="field" value={value} onChange={(e) => onChange(e.target.value as Tri)}>
        <option value="">Not set</option>
        <option value="yes">Yes</option>
        <option value="no">No</option>
      </select>
    </div>
  );
}
