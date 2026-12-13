"use client";

import Link from "next/link";
import { useId, useState, useSyncExternalStore } from "react";
import { addDays, taskById } from "@/core/engine";
import { api } from "@/lib/client-api";
import { useApp } from "../app-context";
import { TOUR_EVENT } from "../onboarding";
import { play } from "../sound";
import { TaskRow } from "../task-row";
import { Icon, PrioTag, type IconName } from "../ui";

const noSub = () => () => {};

export function MoreScreen() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">More</h1>
      {/* Phones have no room for Insights in the tab bar. */}
      <Link href="/dashboard/insights" className="panel flex items-center gap-3 p-4 md:hidden">
        <span className="grid size-10 place-items-center rounded-xl bg-accent-soft text-accent">
          <Icon name="chart" />
        </span>
        <span className="flex-1">
          <span className="block font-semibold">Insights</span>
          <span className="block text-xs text-muted">Focus per day, streaks, where your time went</span>
        </span>
        <Icon name="chev" size={18} className="text-muted" />
      </Link>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <div className="space-y-5">
          <WeekPlanner />
          <Settings />
          <SoundMovement />
        </div>
        <div className="space-y-5">
          <Help />
          <Status />
          <History />
          <Backup />
        </div>
      </div>
    </div>
  );
}

function Card({ icon, title, children, id }: { icon: IconName; title: React.ReactNode; children: React.ReactNode; id: string }) {
  return (
    <section className="panel p-5 sm:p-6" aria-labelledby={id}>
      <h2 id={id} className="mb-4 flex items-center gap-2 text-base font-semibold">
        <Icon name={icon} size={18} className="text-accent" />
        {title}
      </h2>
      {children}
    </section>
  );
}

/* ---------- One Thing: weekly planner ---------- */

function WeekPlanner() {
  const app = useApp();
  const [wk, setWk] = useState(0);
  const base = addDays(app.today, wk * 7);
  const dow = new Date(`${base}T00:00`).getDay();
  const start = addDays(base, -((dow - app.settings.weekStart + 7) % 7));
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const STATUS = { ns: "Not started", ip: "In progress", dn: "Done" };
  return (
    <Card icon="target" id="wp-h" title="One Thing · weekly planner">
      <div className="-mt-2 mb-4 flex flex-wrap items-center gap-2">
        <p className="hint mr-auto">Pick one priority per day.</p>
        <div className="flex gap-1">
          <button type="button" className="btn btn-quiet btn-icon !size-9 !min-h-9" onClick={() => setWk(wk - 1)} aria-label="Previous week">
            <Icon name="chevL" size={18} />
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setWk(0)}>
            This week
          </button>
          <button type="button" className="btn btn-quiet btn-icon !size-9 !min-h-9" onClick={() => setWk(wk + 1)} aria-label="Next week">
            <Icon name="chev" size={18} />
          </button>
        </div>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2">
        {days.map((d) => {
          const p = app.state.prio[d];
          const t = taskById(app.world, p?.taskId);
          return (
            <li key={d}>
              <button
                type="button"
                onClick={() => app.open({ kind: "prio", day: d })}
                className={`flex min-h-20 w-full flex-col items-start gap-1 rounded-2xl border p-3 text-left transition-colors hover:border-line-strong ${
                  d === app.today ? "border-accent bg-accent-soft/60" : "border-line"
                }`}
              >
                <span className="text-xs text-muted">
                  <b className="text-text">{new Date(`${d}T00:00`).toLocaleDateString([], { weekday: "long" })}</b> ·{" "}
                  {new Date(`${d}T00:00`).toLocaleDateString([], { month: "short", day: "numeric" })}
                </span>
                {t ? (
                  <>
                    <span className="line-clamp-2 text-sm font-medium">{t.title}</span>
                    <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
                      <PrioTag t={t} />
                      {STATUS[p!.status]}
                      {p!.start && ` · ${p!.start}${p!.end ? `–${p!.end}` : ""}`}
                    </span>
                  </>
                ) : (
                  <span className="text-sm text-muted">Choose the One Thing</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/* ---------- Settings ---------- */

function Settings() {
  const app = useApp();
  const id = useId();
  const tz = useSyncExternalStore(noSub, () => Intl.DateTimeFormat().resolvedOptions().timeZone, () => "");
  return (
    <Card icon="sun" id={`${id}-h`} title="Settings">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor={`${id}-th`}>
            Theme
          </label>
          <select id={`${id}-th`} className="field" value={app.settings.theme ?? "dark"} onChange={(e) => app.updateSettings({ theme: e.target.value as "auto" | "light" | "dark" })}>
            <option value="auto">Match device</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor={`${id}-ws`}>
            Start of week
          </label>
          <select id={`${id}-ws`} className="field" value={app.settings.weekStart} onChange={(e) => app.updateSettings({ weekStart: Number(e.target.value) as 0 | 1 })}>
            <option value={1}>Monday</option>
            <option value={0}>Sunday</option>
          </select>
        </div>
      </div>
      <p className="mt-4 text-sm">
        <span className="text-muted">Timezone:</span> {tz || "…"} <span className="hint">(from this device, DST-aware)</span>
      </p>
    </Card>
  );
}

function SoundMovement() {
  const app = useApp();
  const id = useId();
  const [asked, setAsked] = useState<NotificationPermission | null>(null);
  const sysPerm = useSyncExternalStore(noSub, () => ("Notification" in window ? Notification.permission : "unsupported"), () => "unsupported" as const);
  const perm = asked ?? sysPerm;
  return (
    <Card icon="sound" id={`${id}-h`} title="Sound & movement">
      <div className="space-y-4">
        <Toggle label="Mute sounds" checked={app.sound.mute} onChange={(v) => app.updateSettings({ sound: { mute: v } })} />
        <div>
          <label className="label" htmlFor={`${id}-v`}>
            Volume · {app.sound.vol}%
          </label>
          <input
            id={`${id}-v`}
            type="range"
            min={0}
            max={100}
            step={5}
            className="w-full accent-[var(--primary)]"
            defaultValue={app.sound.vol}
            onPointerUp={(e) => app.updateSettings({ sound: { vol: Number((e.target as HTMLInputElement).value) } })}
            onKeyUp={(e) => app.updateSettings({ sound: { vol: Number((e.target as HTMLInputElement).value) } })}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => play("done", app.sound, true)}>
            Test completion
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => play("move", app.sound, true)}>
            Test movement
          </button>
        </div>
        <hr className="border-line" />
        <Toggle label="Movement reminders" checked={app.move.on} onChange={(v) => app.updateSettings({ movement: { on: v } })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor={`${id}-e`}>
              Remind me every
            </label>
            <select id={`${id}-e`} className="field" value={app.move.every} onChange={(e) => app.updateSettings({ movement: { every: Number(e.target.value) } })} disabled={!app.move.on}>
              {[20, 30, 40, 50, 60].map((x) => (
                <option key={x} value={x}>
                  {x} min of focus
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor={`${id}-b`}>
              Break length
            </label>
            <select id={`${id}-b`} className="field" value={app.move.breakSec} onChange={(e) => app.updateSettings({ movement: { breakSec: Number(e.target.value) } })} disabled={!app.move.on}>
              <option value={30}>30 seconds</option>
              <option value={60}>1 minute</option>
              <option value={120}>2 minutes</option>
              <option value={180}>3 minutes</option>
            </select>
          </div>
        </div>
        {perm !== "unsupported" && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={perm !== "default"}
            onClick={async () => setAsked(await Notification.requestPermission())}
          >
            {perm === "granted" ? "✓ Notifications on" : perm === "denied" ? "Notifications blocked in browser settings" : "Enable notifications"}
          </button>
        )}
        <p className="hint">Sound plays while Focusy is open, including in a background tab. Timers catch up the next time you open it.</p>
      </div>
    </Card>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 text-sm">
      {label}
      <span className="relative inline-flex">
        <input type="checkbox" role="switch" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-7 w-12 rounded-full bg-line-strong transition-colors peer-checked:bg-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent" />
        <span className="absolute left-1 top-1 size-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

/* ---------- Help & status ---------- */

function Help() {
  return (
    <Card icon="info" id="help-h" title="Help">
      <button type="button" className="btn btn-ghost" onClick={() => window.dispatchEvent(new Event(TOUR_EVENT))}>
        Replay welcome tour
      </button>
      <p className="hint mt-2">A 30-second tour of what makes Focusy different. It uses sample tasks only.</p>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        <dt>
          <kbd className="rounded-md border border-line px-2 py-0.5 font-mono text-xs">N</kbd>
        </dt>
        <dd className="text-muted">New task</dd>
        <dt>
          <kbd className="rounded-md border border-line px-2 py-0.5 font-mono text-xs">/</kbd>
        </dt>
        <dd className="text-muted">Search deadlines</dd>
        <dt>
          <kbd className="rounded-md border border-line px-2 py-0.5 font-mono text-xs">↑ ↓</kbd>
        </dt>
        <dd className="text-muted">Move a focused calendar block by 15 minutes</dd>
      </dl>
    </Card>
  );
}

function Status() {
  const app = useApp();
  const online = useSyncExternalStore(
    (cb) => {
      window.addEventListener("online", cb);
      window.addEventListener("offline", cb);
      return () => {
        window.removeEventListener("online", cb);
        window.removeEventListener("offline", cb);
      };
    },
    () => navigator.onLine,
    () => true,
  );
  const pending = app.session.pending.length;
  return (
    <Card icon="check" id="status-h" title="Status">
      <ul className="space-y-2 text-sm">
        <li className="flex items-center gap-2">
          <i className={`size-2 rounded-full ${online ? "bg-[var(--ok)]" : "bg-[var(--warn)]"}`} aria-hidden="true" />
          {online ? "Connected · changes save to your account" : "Offline · focus sessions are kept on this device until you reconnect"}
        </li>
        <li className="flex items-center gap-2">
          <i className={`size-2 rounded-full ${pending ? "bg-[var(--warn)]" : "bg-[var(--ok)]"}`} aria-hidden="true" />
          {pending ? `${pending} finished session${pending === 1 ? "" : "s"} waiting to sync` : "All focus sessions synced"}
        </li>
      </ul>
    </Card>
  );
}

function History() {
  const app = useApp();
  const [n, setN] = useState(10);
  const done = app.state.tasks.filter((t) => t.status === "done").sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""));
  return (
    <Card icon="history" id="hist-h" title={<>History <span className="text-sm font-normal text-muted">· {done.length} completed</span></>}>
      {done.length ? (
        <div className="space-y-2">
          {done.slice(0, n).map((t) => (
            <TaskRow key={t.id} t={t} compact />
          ))}
          {done.length > n && (
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => setN(n + 20)}>
              Show more
            </button>
          )}
        </div>
      ) : (
        <p className="hint">Completed tasks appear here. Tap the circle to undo.</p>
      )}
    </Card>
  );
}

/* ---------- Backup & restore ---------- */

function Backup() {
  const app = useApp();
  const id = useId();
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    try {
      const data = await api.backup();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `focusy-backup-${app.today}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch {
      app.toast("Couldn't create the backup.", { tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(await api.backup()));
      app.toast("Backup copied");
    } catch {
      app.toast("Couldn't copy. Use Download instead.", { tone: "error" });
    }
  }

  async function restore(raw: string) {
    setErr(null);
    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      return setErr("That isn't valid backup text.");
    }
    app.open({
      kind: "confirm",
      title: "Restore this backup?",
      body: "It replaces all your current tasks, sessions and plans. A copy of what's there now downloads first.",
      confirmLabel: "Replace my data",
      danger: true,
      onConfirm: () => doRestore(data),
    });
  }

  async function doRestore(data: unknown) {
    setBusy(true);
    try {
      const { previous } = await api.restore(data);
      const blob = new Blob([JSON.stringify(previous, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `focusy-before-restore-${app.today}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
      await app.refresh();
      setText("");
      app.toast("Backup restored");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Restore failed.");
    } finally {
      setBusy(false);
    }
  }

  function wipe() {
    app.open({
      kind: "confirm",
      title: "Delete all your data?",
      body: "All tasks, sessions and plans are deleted for good. Download a backup first if you might need them.",
      confirmLabel: "Delete everything",
      danger: true,
      onConfirm: doWipe,
    });
  }

  async function doWipe() {
    setBusy(true);
    try {
      await api.deleteAll();
      await app.refresh();
      app.toast("All data deleted");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card icon="download" id={`${id}-h`} title="Backup & restore">
      <p className="hint">Download a copy of all your tasks, sessions and plans and keep it somewhere safe.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" onClick={download} disabled={busy}>
          <Icon name="download" size={18} /> Download backup
        </button>
        <button type="button" className="btn btn-ghost" onClick={copy} disabled={busy}>
          Copy as text
        </button>
      </div>
      <hr className="my-5 border-line" />
      <label className="label" htmlFor={`${id}-r`}>
        Restore from a backup
      </label>
      <p className="hint mb-2">Your current data is downloaded first, then replaced.</p>
      <input
        type="file"
        accept="application/json,.json"
        aria-label="Choose a backup file"
        className="mb-2 block w-full text-sm text-muted file:mr-3 file:rounded-xl file:border-0 file:bg-accent-soft file:px-4 file:py-2.5 file:text-sm file:font-semibold file:text-text"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) await restore(await f.text());
          e.target.value = "";
        }}
      />
      <textarea id={`${id}-r`} className="field font-mono text-xs" rows={3} placeholder="…or paste backup text" value={text} onChange={(e) => setText(e.target.value)} />
      {err && (
        <p role="alert" className="mt-2 text-sm text-[var(--bad)]">
          {err}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn btn-ghost" onClick={() => restore(text)} disabled={busy || !text.trim()}>
          Restore
        </button>
        <button type="button" className="btn btn-danger ml-auto" onClick={wipe} disabled={busy}>
          Delete all data
        </button>
      </div>
    </Card>
  );
}
