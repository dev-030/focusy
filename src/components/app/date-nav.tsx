"use client";

import { useEffect, useRef, useState } from "react";
import { addDays } from "@/core/engine";
import { Icon, usePresence } from "./ui";

const monthOf = (d: string) => d.slice(0, 7);
const shiftMonth = (m: string, n: number) => {
  const [y, mo] = m.split("-").map(Number);
  const d = new Date(y, mo - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

/**
 * Previous / pick / next control for the Day and Week views. The middle button opens a month
 * calendar; in week mode the whole selected week is highlighted and picking any day jumps to its week.
 */
export function DateNav({
  label,
  sub,
  unit,
  value,
  today,
  weekStart,
  onPrev,
  onNext,
  onPick,
}: {
  label: string;
  sub?: string;
  unit: "day" | "week";
  /** Selected day, or the first day of the selected week. */
  value: string;
  today: string;
  weekStart: number;
  onPrev: () => void;
  onNext: () => void;
  onPick: (day: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const { shown, leaving } = usePresence(open ? true : null, 150);
  // A week opens on the month holding most of it (its middle day).
  const home = unit === "week" ? addDays(value, 3) : value;
  const [month, setMonth] = useState(monthOf(home));
  const [cursor, setCursor] = useState(value);
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const weekEnd = addDays(value, 6);

  function show() {
    setMonth(monthOf(home));
    setCursor(value);
    setOpen(true);
  }
  function pick(d: string) {
    setOpen(false);
    onPick(d);
    trigger.current?.focus();
  }

  // Close on Escape or a click outside; put focus on the selected day when it opens.
  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>("[tabindex='0'][data-day]")?.focus());
    const onDown = (e: PointerEvent) => !box.current?.parentElement?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Six rows of days, starting on the user's first day of the week.
  const first = `${month}-01`;
  const lead = (new Date(`${first}T00:00`).getDay() - weekStart + 7) % 7;
  const cells = Array.from({ length: 42 }, (_, i) => addDays(first, i - lead));
  const heads = cells.slice(0, 7).map((d) => new Date(`${d}T00:00`).toLocaleDateString([], { weekday: "narrow" }));
  const title = new Date(`${first}T00:00`).toLocaleDateString([], { month: "long", year: "numeric" });

  function onGridKey(e: React.KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = addDays(cursor, step);
    setCursor(next);
    setMonth(monthOf(next));
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>(`[data-day="${next}"]`)?.focus());
  }

  const arrow = "grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-white/[0.08] hover:text-text";
  return (
    <div className="relative">
      <div className="glass flex h-11 items-center gap-0.5 !rounded-full !border-white/[0.14] p-1">
        <button type="button" className={arrow} onClick={onPrev} aria-label={`Previous ${unit}`}>
          <Icon name="chevL" size={18} />
        </button>
        <button
          ref={trigger}
          type="button"
          className={`flex h-9 items-center gap-2 rounded-full px-3 text-sm leading-none transition-colors hover:bg-white/[0.08] ${open ? "bg-white/[0.08]" : ""}`}
          onClick={() => (open ? setOpen(false) : show())}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={`${label}${sub ? `, ${sub}` : ""}. Choose a ${unit}.`}
        >
          <span className="font-semibold">{label}</span>
          {sub && <span className="text-muted">{sub}</span>}
          <Icon name="cal" size={18} className="text-muted" />
        </button>
        <button type="button" className={arrow} onClick={onNext} aria-label={`Next ${unit}`}>
          <Icon name="chev" size={18} />
        </button>
      </div>

      {shown && (
        <div
          ref={box}
          role="dialog"
          aria-label={`Choose a ${unit}`}
          className={`glass absolute left-0 top-[calc(100%+0.5rem)] z-50 w-[19rem] origin-top-left !rounded-3xl !border-white/[0.12] p-3 ${
            leaving ? "pointer-events-none [animation:pop-out_.15s_cubic-bezier(.4,0,1,1)_forwards]" : "[animation:pop-in_.18s_cubic-bezier(.2,.8,.2,1)]"
          }`}
          // The page under the popover has no glow, so it gets a solid enough base to stay readable.
          style={{ background: "linear-gradient(180deg, rgba(36,27,78,0.985), rgba(19,14,42,0.99))", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.07), 0 28px 60px -20px rgba(0,0,0,0.85)" }}
        >
          <div className="mb-2 flex items-center gap-1 pl-2">
            <p className="mr-auto text-sm font-semibold" aria-live="polite">
              {title}
            </p>
            <button type="button" className={arrow} onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month">
              <Icon name="chevL" size={16} />
            </button>
            <button type="button" className={arrow} onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Next month">
              <Icon name="chev" size={16} />
            </button>
          </div>

          <div className="grid grid-cols-7 text-center text-[11px] font-medium text-muted" aria-hidden="true">
            {heads.map((h, i) => (
              <span key={i} className="py-1.5">
                {h}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-y-0.5" role="grid" onKeyDown={onGridKey}>
            {cells.map((d) => {
              const inMonth = monthOf(d) === month;
              const sel = unit === "day" ? d === value : d >= value && d <= weekEnd;
              const edge = unit === "week" && sel ? (d === value ? "rounded-l-full" : d === weekEnd ? "rounded-r-full" : "") : "rounded-full";
              return (
                <div key={d} className={`flex justify-center ${unit === "week" && sel ? `bg-white/[0.07] ${edge}` : ""}`}>
                  <button
                    type="button"
                    data-day={d}
                    tabIndex={d === cursor ? 0 : -1}
                    onClick={() => pick(d)}
                    aria-current={d === today ? "date" : undefined}
                    aria-pressed={sel}
                    aria-label={new Date(`${d}T00:00`).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
                    className={`relative grid size-9 place-items-center rounded-full text-sm tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                      (unit === "day" && sel) || (unit === "week" && d === value)
                        ? "border border-white/20 bg-[linear-gradient(160deg,rgba(160,136,255,0.75),rgba(108,76,240,0.55))] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]"
                        : inMonth
                          ? "text-text hover:bg-white/[0.08]"
                          : "text-muted/40 hover:bg-white/[0.05] hover:text-muted"
                    }`}
                  >
                    {Number(d.slice(8))}
                    {d === today && <span className="absolute bottom-1 size-1 rounded-full bg-accent" aria-hidden="true" />}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="mt-2 flex items-center justify-between border-t border-white/[0.06] pt-2">
            <button type="button" className="h-8 rounded-full px-3 text-xs font-medium text-accent transition-colors hover:bg-white/[0.07]" onClick={() => pick(today)}>
              {unit === "day" ? "Today" : "This week"}
            </button>
            <button type="button" className="h-8 rounded-full px-3 text-xs text-muted transition-colors hover:bg-white/[0.07] hover:text-text" onClick={() => setOpen(false)}>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
