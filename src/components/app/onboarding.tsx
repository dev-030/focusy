"use client";

import { useEffect, useId, useState } from "react";
import { useApp } from "./app-context";
import { ClimbScene } from "./scenes";
import { Icon, P_COLORS } from "./ui";

export const TOUR_EVENT = "focusy:tour";

const SAMPLE = [
  { title: "SAT practice", min: 90, q: 0 },
  { title: "Eco presentation", min: 60, q: 1 },
  { title: "CSTEP research", min: 60, q: 1 },
  { title: "Reply to group chat", min: 10, q: 2 },
];
const QUADS = ["Do first", "Schedule", "Delegate", "Eliminate"];
const SLOTS = ["9:00 AM", "11:00 AM", "2:00 PM", "4:00 PM"];

/** Three-step welcome tour with sample data only; nothing here touches the user's tasks. */
export function Onboarding() {
  const app = useApp();
  const id = useId();
  const [open, setOpen] = useState(() => app.settings.onboarded !== true);
  const [step, setStep] = useState(0);
  const [days, setDays] = useState(5);
  const [slot, setSlot] = useState<string | null>(null);
  const [demo, setDemo] = useState<number | null>(null);
  const [now, setNow] = useState(0);

  useEffect(() => {
    const replay = () => {
      setStep(0);
      setDemo(null);
      setOpen(true);
    };
    window.addEventListener(TOUR_EVENT, replay);
    return () => window.removeEventListener(TOUR_EVENT, replay);
  }, []);

  useEffect(() => {
    if (demo === null) return;
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(t);
  }, [demo]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  function done() {
    setOpen(false);
    if (app.settings.onboarded !== true) app.updateSettings({ onboarded: true });
  }

  // Step 2: 6 hours of work left; each day offers 1h of free time.
  const work = 6 * 60;
  const avail = days * 60;
  const feasible = avail >= work * 1.2 ? "on" : avail >= work ? "risk" : "no";
  const FEAS = { on: ["On track", "var(--ok)"], risk: ["At risk", "var(--warn)"], no: ["Not feasible", "var(--bad)"] } as const;

  // Step 3: a 5-minute demo compressed into 10 seconds.
  const demoP = demo === null ? 0 : Math.min(1, (now - demo) / 10_000);

  const steps = [
    {
      title: "Focus on what matters.",
      body: "Answer two questions per task: is it important, is it urgent? Focusy sorts everything into P1 to P4 so the right work rises to the top.",
      art: (
        <div className="grid grid-cols-2 gap-2">
          {QUADS.map((q, i) => (
            <div key={q} className="rounded-2xl border border-line p-3" style={{ background: `color-mix(in srgb, ${P_COLORS[i]} 10%, transparent)` }}>
              <p className="text-xs font-bold" style={{ color: P_COLORS[i] }}>
                P{i + 1} · {q}
              </p>
              <ul className="mt-2 space-y-1.5">
                {SAMPLE.filter((s) => s.q === i).map((s) => (
                  <li key={s.title} className="flex justify-between gap-2 rounded-lg bg-bg-raised/80 px-2 py-1.5 text-xs">
                    <span className="truncate">{s.title}</span>
                    <span className="shrink-0 text-muted">{s.min} min</span>
                  </li>
                ))}
                {!SAMPLE.some((s) => s.q === i) && <li className="text-xs text-muted">Nothing here. Good.</li>}
              </ul>
            </div>
          ))}
        </div>
      ),
    },
    {
      title: "Never be surprised by a deadline.",
      body: "Focusy compares the work remaining with the free time before each deadline, and warns you while there is still time to act.",
      art: (
        <div className="space-y-4 rounded-2xl border border-line p-4">
          <div className="flex items-center justify-between text-sm">
            <span>Research report</span>
            <span className="tag" style={{ "--c": FEAS[feasible][1] } as React.CSSProperties}>
              {FEAS[feasible][0]}
            </span>
          </div>
          <Bar label="Work remaining" value={work} max={600} color="var(--p2)" text="6h" />
          <Bar label="Available time" value={avail} max={600} color="var(--accent)" text={`${days}h`} />
          <div>
            <label htmlFor={`${id}-d`} className="label">
              Days until the deadline: {days}
            </label>
            <input id={`${id}-d`} type="range" min={2} max={10} value={days} onChange={(e) => setDays(Number(e.target.value))} className="w-full accent-[var(--primary)]" />
          </div>
        </div>
      ),
    },
    {
      title: "One task. Real progress.",
      body: "Pick your One Thing, choose when, and climb. Every focused minute moves you up the mountain.",
      art: (
        <div className="space-y-3">
          <div className="relative aspect-[600/330] overflow-hidden rounded-2xl">
            <ClimbScene progress={demoP} checkpoints={[0.25, 0.5, 0.75, 1]} moving={demo !== null && demoP < 1} />
            {demoP >= 1 && (
              <p className="absolute inset-x-0 bottom-3 mx-auto w-max rounded-full bg-black/50 px-4 py-1.5 text-sm font-semibold text-white">Summit reached ✓</p>
            )}
          </div>
          <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Pick a time (demo)">
            {SLOTS.map((s) => (
              <button key={s} type="button" role="radio" aria-checked={slot === s} onClick={() => setSlot(s)} className={`btn btn-sm !px-1 ${slot === s ? "btn-primary" : "btn-ghost"}`}>
                {s}
              </button>
            ))}
          </div>
          <button type="button" className="btn btn-ghost w-full" onClick={() => setDemo(Date.now())}>
            <Icon name="play" size={14} filled /> Start 5-min focus (demo)
          </button>
        </div>
      ),
    },
  ];
  const s = steps[step];

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby={`${id}-t`}>
      <div className="sheet-backdrop absolute inset-0" aria-hidden="true" />
      <div className="sheet relative flex max-h-[96dvh] w-full flex-col overflow-y-auto rounded-t-3xl border border-line bg-bg-raised p-5 shadow-2xl sm:max-w-lg sm:rounded-3xl sm:p-7">
        <div className="mb-5 flex items-center gap-2">
          {steps.map((_, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-accent" : "bg-line-strong"}`} />
          ))}
          <button type="button" className="btn btn-quiet btn-sm ml-2" onClick={done}>
            Skip
          </button>
        </div>
        <p className="eyebrow">Welcome to Focusy · {step + 1} of 3</p>
        <h2 id={`${id}-t`} className="mt-1 text-2xl font-semibold tracking-tight">
          {s.title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
        <div className="mt-5">{s.art}</div>
        <div className="safe-bottom mt-6 flex gap-2">
          {step > 0 && (
            <button type="button" className="btn btn-ghost" onClick={() => setStep(step - 1)}>
              Back
            </button>
          )}
          {step < 2 ? (
            <button type="button" className="btn btn-primary flex-1" onClick={() => setStep(step + 1)}>
              Next
            </button>
          ) : (
            <button type="button" className="btn btn-primary flex-1" onClick={done}>
              Start my journey <Icon name="check" size={18} />
            </button>
          )}
        </div>
        <p className="hint mt-3 text-center">This tour uses sample tasks only.</p>
      </div>
    </div>
  );
}

function Bar({ label, value, max, color, text }: { label: string; value: number; max: number; color: string; text: string }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs">
        <span className="text-muted">{label}</span>
        <b>{text}</b>
      </div>
      <div className="pbar !h-2.5">
        <i style={{ width: `${Math.min(100, (value / max) * 100)}%`, background: color }} />
      </div>
    </div>
  );
}
