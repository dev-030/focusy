"use client";

import { useEffect, useId, useRef, useState, type DragEvent, type FormEvent, type PointerEvent } from "react";
import { MiniScene } from "@/components/app/scenes";
import { ProgressLine } from "@/components/ui";
import { confetti } from "@/lib/confetti";

// Playable demos of the app for the marketing pages. They run on sped-up time and save nothing.

const SESSION = 25 * 60; // seconds in one demo focus session
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const hm = (m: number) => `${Math.floor(m / 60)}h${m % 60 ? ` ${Math.round(m % 60)}m` : ""}`;

/** Runs `tick` every `ms` while `on`; the latest `tick` is always used. */
function useTicker(on: boolean, ms: number, tick: () => void) {
  const ref = useRef(tick);
  useEffect(() => {
    ref.current = tick;
  });
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => ref.current(), ms);
    return () => clearInterval(id);
  }, [on, ms]);
}

/** Circular focus countdown. Press play: it runs at 60x speed and "logs" the session when done. */
export function FocusRing({ time = "18:24", caption = "Draft chapter 3", size = 220 }: { time?: string; caption?: string; size?: number }) {
  const start = (() => {
    const [m, s] = time.split(":").map(Number);
    return m * 60 + (s || 0);
  })();
  const [left, setLeft] = useState(start);
  const [running, setRunning] = useState(false);
  const [saved, setSaved] = useState(0);
  const btn = useRef<HTMLButtonElement>(null);
  const grad = useId().replace(/:/g, "");
  useTicker(running, 100, () => {
    if (left > 6) return setLeft(left - 6);
    setRunning(false);
    setSaved((n) => n + 1);
    setLeft(SESSION);
    const r = btn.current?.getBoundingClientRect();
    confetti(r && { x: r.left + r.width / 2, y: r.top });
  });
  const r = 90;
  const c = 2 * Math.PI * r;
  return (
    <div className="flex flex-col items-center">
      <figure className="relative mx-auto" style={{ width: size, height: size }}>
        <svg viewBox="0 0 200 200" className={`size-full ${running ? "" : "breathe"}`} aria-hidden="true">
          <circle cx="100" cy="100" r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="6" />
          <circle
            cx="100"
            cy="100"
            r={r}
            fill="none"
            stroke={`url(#${grad})`}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={`${(c * left) / SESSION} ${c}`}
            transform="rotate(-90 100 100)"
            className="glow-ring"
            style={{ transition: "stroke-dasharray .1s linear" }}
          />
          <defs>
            <linearGradient id={grad} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#6c5ce7" />
              <stop offset="1" stopColor="#a78bfa" />
            </linearGradient>
          </defs>
        </svg>
        <figcaption className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-4xl font-light tabular-nums tracking-tight" aria-hidden="true">
            {mmss(left)}
          </span>
          <span className="mt-1 text-xs text-muted">{caption}</span>
          {saved > 0 && (
            <span key={saved} className="pop mt-2 rounded-full bg-safe/15 px-2.5 py-0.5 text-[11px] font-medium text-safe">
              +25 min logged{saved > 1 ? ` ×${saved}` : ""}
            </span>
          )}
        </figcaption>
      </figure>
      <p className="sr-only" aria-live="polite">
        {saved ? `Demo session saved. ${saved} logged.` : ""}
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <button
          ref={btn}
          type="button"
          onClick={() => setRunning((x) => !x)}
          className="lift inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-white shadow-[0_0_20px_rgba(108,92,231,0.5)]"
        >
          {running ? "❚❚ Pause" : left < start || saved ? "▶ Resume" : "▶ Try the timer"}
        </button>
        <button
          type="button"
          onClick={() => {
            setRunning(false);
            setLeft(start);
          }}
          className="lift inline-flex h-11 items-center rounded-full border border-line-strong px-5 text-sm"
        >
          Reset
        </button>
      </div>
      <p className="mt-3 text-xs text-muted">Demo runs at 60× speed.</p>
    </div>
  );
}

type Mini = { id: number; title: string; meta: string; dot: string; done: boolean };

/** Hero mockup of the Today screen: tilt it, add tasks, tick them off, run a focus session. */
export function TodayPreview() {
  const card = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const [logged, setLogged] = useState(300); // minutes of 480
  const [left, setLeft] = useState(SESSION);
  const [running, setRunning] = useState(false);
  const [draft, setDraft] = useState("");
  const [tasks, setTasks] = useState<Mini[]>([
    { id: 1, title: "Client proposal", meta: "Tomorrow · 1h 30m/day", dot: "bg-urgent", done: false },
    { id: 2, title: "Exam revision", meta: "In 6 days · 45m/day", dot: "bg-upcoming", done: false },
  ]);
  const goal = 480;
  const sum = Math.min(goal, logged + (SESSION - left) / 60);
  useTicker(running, 50, () => {
    const next = left - 15;
    if (next > 0 && logged + (SESSION - next) / 60 < goal) return setLeft(next);
    setRunning(false);
    setLogged(Math.min(goal, logged + (SESSION - Math.max(0, next)) / 60));
    setLeft(SESSION);
    const r = btn.current?.getBoundingClientRect();
    confetti(r && { x: r.left + r.width / 2, y: r.top }, 36);
  });

  function tilt(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse" || !card.current) return;
    const r = card.current.getBoundingClientRect();
    card.current.style.setProperty("--rx", `${(0.5 - (e.clientY - r.top) / r.height) * 4}deg`);
    card.current.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 5}deg`);
  }
  function add(e: FormEvent) {
    e.preventDefault();
    const title = draft.trim();
    if (!title) return;
    setTasks((t) => [{ id: Date.now(), title, meta: "Just added · no deadline", dot: "bg-accent", done: false }, ...t].slice(0, 4));
    setDraft("");
  }
  const summit = sum >= goal;

  return (
    <div
      ref={card}
      onPointerMove={tilt}
      onPointerLeave={() => {
        card.current?.style.setProperty("--rx", "0deg");
        card.current?.style.setProperty("--ry", "0deg");
      }}
      className="tilt card-surface relative w-full max-w-sm rounded-[28px] p-5 shadow-[0_30px_80px_-20px_rgba(108,92,231,0.45)]"
    >
      <p className="sr-only">Interactive demo of the Focusy Today screen. Nothing you do here is saved.</p>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-xs text-muted">Wednesday</p>
          <p className="text-lg font-semibold">Today</p>
        </div>
        <span className="rounded-full border border-line px-2.5 py-1 text-[11px] text-muted">Try me</span>
      </div>

      <form
        onSubmit={add}
        className="mb-4 flex items-center gap-2 rounded-2xl border border-line bg-bg-raised px-4 transition-[border-color,box-shadow] focus-within:border-accent/70 focus-within:shadow-[0_0_0_3px_var(--accent-soft)]"
      >
        <span className="text-accent" aria-hidden="true">
          ＋
        </span>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Quick add a task…"
          aria-label="Quick add a task (demo)"
          maxLength={40}
          className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
        />
        {draft && (
          <button type="submit" className="pop rounded-full bg-primary px-3 py-1 text-xs font-medium text-white">
            Add
          </button>
        )}
      </form>

      <div className="relative mb-4 overflow-hidden rounded-2xl border border-accent/30 bg-accent-soft p-4">
        <div className="pointer-events-none absolute inset-y-0 right-0 w-[46%] opacity-90 [mask-image:linear-gradient(to_left,black_60%,transparent)]" aria-hidden="true">
          <MiniScene progress={sum / goal} moving={running} />
        </div>
        <div className="relative">
          <p className="text-xs font-semibold text-accent">The One Thing</p>
          <p className="mt-1.5 max-w-[62%] font-medium">Finish research report draft</p>
          <div className="mt-3 max-w-[62%]">
            <ProgressLine value={(sum / goal) * 100} label="Report progress" showText={false} />
            <div className="mt-1.5 flex justify-between text-[11px] text-muted">
              <span className="tabular-nums">{hm(Math.floor(sum))} of 8h</span>
              <span>Due Fri</span>
            </div>
          </div>
          <button
            ref={btn}
            type="button"
            onClick={() => {
              if (!summit) return setRunning((x) => !x);
              setLogged(300);
              setLeft(SESSION);
            }}
            className="lift mt-4 flex h-10 w-full items-center justify-center rounded-full bg-primary text-sm font-medium text-white shadow-[0_0_20px_rgba(108,92,231,0.5)]"
          >
            {summit ? "🎉 Summit! Climb again" : running ? `❚❚ ${mmss(left)} · Focusing` : "▶  Start Focus"}
          </button>
        </div>
      </div>

      <p className="mb-2 text-xs font-medium text-muted">Needs attention</p>
      <ul className="space-y-2">
        {tasks.map((t) => (
          <li key={t.id} className="pop">
            <button
              type="button"
              aria-pressed={t.done}
              onClick={() => {
                setTasks((ts) => ts.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)));
                if (!t.done) confetti(undefined, 18);
              }}
              className="lift flex w-full items-center gap-3 rounded-xl border border-line px-3 py-2.5 text-left hover:bg-card-2"
            >
              <span
                key={String(t.done)}
                className={`pop grid size-5 shrink-0 place-items-center rounded-full border-2 text-[10px] ${t.done ? "border-safe bg-safe text-bg" : "border-line-strong"}`}
                aria-hidden="true"
              >
                {t.done ? "✓" : <span className={`size-2 rounded-full ${t.dot}`} />}
              </span>
              <span className="min-w-0">
                <span className={`block truncate text-sm transition-colors ${t.done ? "text-muted line-through" : ""}`}>{t.title}</span>
                <span className="block text-[11px] text-muted">{t.done ? "Done. Nice one." : t.meta}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

const QUADS = [
  { id: "do", title: "Do first", sub: "Urgent · Important", color: "text-p1" },
  { id: "sch", title: "Schedule", sub: "Important", color: "text-p3" },
  { id: "del", title: "Delegate", sub: "Urgent", color: "text-p2" },
  { id: "eli", title: "Later", sub: "Neither", color: "text-p4" },
] as const;
type Quad = (typeof QUADS)[number]["id"];

/** Eisenhower Matrix: drag a task (or tap it, then tap "Move here") to another quadrant. */
export function MatrixPreview() {
  const [where, setWhere] = useState<Record<string, Quad>>({
    "Client proposal": "do",
    "Research report": "sch",
    "Exam revision": "sch",
    "Reply to venue": "del",
    "Tidy notes": "eli",
  });
  const [picked, setPicked] = useState<string | null>(null);
  const [moved, setMoved] = useState<{ task: string; n: number } | null>(null);
  const move = (task: string, q: Quad) => {
    setWhere((w) => ({ ...w, [task]: q }));
    setPicked(null);
    setMoved((m) => ({ task, n: (m?.n ?? 0) + 1 }));
  };
  const drop = (q: Quad) => (e: DragEvent) => {
    e.preventDefault();
    const task = e.dataTransfer.getData("text/plain");
    if (task in where) move(task, q);
  };
  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        {QUADS.map((q) => (
          <div
            key={q.id}
            onDragOver={(e) => e.preventDefault()}
            onDrop={drop(q.id)}
            className={`min-h-28 rounded-2xl border bg-bg-raised p-3 transition-colors ${picked && where[picked] !== q.id ? "border-dashed border-accent/60" : "border-line"}`}
          >
            <p className={`text-xs font-semibold ${q.color}`}>{q.title}</p>
            <p className="text-[10px] text-muted">{q.sub}</p>
            <ul className="mt-2 space-y-1">
              {Object.entries(where)
                .filter(([, w]) => w === q.id)
                .map(([task]) => (
                  <li key={moved?.task === task ? `${task}-${moved.n}` : task} className={moved?.task === task ? "pop" : undefined}>
                    <button
                      type="button"
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/plain", task);
                        setPicked(task);
                      }}
                      onDragEnd={() => setPicked(null)}
                      onClick={() => setPicked((p) => (p === task ? null : task))}
                      aria-pressed={picked === task}
                      className={`w-full cursor-grab truncate rounded-lg px-2 py-1 text-left text-[11px] transition-colors active:cursor-grabbing ${
                        picked === task ? "wiggle bg-primary text-white" : "bg-card-2 hover:bg-accent-soft"
                      }`}
                    >
                      {task}
                    </button>
                  </li>
                ))}
            </ul>
            {picked && where[picked] !== q.id && (
              <button type="button" onClick={() => move(picked, q.id)} className="pop mt-2 w-full rounded-lg border border-accent/50 px-2 py-1 text-[11px] text-accent hover:bg-accent-soft">
                Move here
              </button>
            )}
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted" aria-live="polite">
        {moved ? `Moved “${moved.task}” to ${QUADS.find((q) => q.id === where[moved.task])?.title}. In the app, it moves everywhere.` : "Drag a task, or tap it and pick where it goes."}
      </p>
    </div>
  );
}

/** Deadline pacing: slide the daily pace and see whether the deadline is still reachable. */
export function DeadlinePreview() {
  const [pace, setPace] = useState(45);
  const leftMin = 270;
  const daysLeft = 6;
  const need = Math.ceil(leftMin / pace);
  const ok = need <= daysLeft;
  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-line bg-bg-raised p-4">
        <div className="flex items-baseline justify-between gap-2">
          <p className="font-medium">Exam revision</p>
          <span
            key={String(ok)}
            className={`pop rounded-full border px-2 py-0.5 text-[11px] ${ok ? "border-safe/40 text-safe" : "border-emergency/50 text-emergency"}`}
          >
            {ok ? `On track · done in ${need} day${need > 1 ? "s" : ""}` : `Won’t make it · needs ${need} days`}
          </span>
        </div>
        <p className="mt-1 text-xs text-muted">
          4h 30m left · due in {daysLeft} days · <span className="tabular-nums text-text">{pace}m a day</span>
        </p>
        <label className="mt-4 block">
          <span className="sr-only">Minutes per day for Exam revision</span>
          <input
            type="range"
            min={15}
            max={120}
            step={15}
            value={pace}
            onChange={(e) => setPace(Number(e.target.value))}
            className="range"
            style={{ ["--fill" as string]: `${((pace - 15) / 105) * 100}%` }}
          />
        </label>
        <div className="mt-1 flex justify-between text-[10px] text-muted" aria-hidden="true">
          <span>15m</span>
          <span>2h a day</span>
        </div>
      </div>
      <div className="rounded-2xl border border-line bg-bg-raised p-4">
        <div className="flex items-baseline justify-between">
          <p className="font-medium">Client proposal</p>
          <span className="rounded-full border border-urgent/40 px-2 py-0.5 text-[11px] text-urgent">Urgent · tomorrow</span>
        </div>
        <p className="mt-1 text-xs text-muted">1h 30m left · do it today</p>
        <div className="mt-3">
          <ProgressLine value={75} label="Client proposal progress" />
        </div>
      </div>
      <p className="text-xs text-muted">Slide the pace: Focusy tells you right away if a deadline is still reachable.</p>
    </div>
  );
}
