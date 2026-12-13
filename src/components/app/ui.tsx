"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { TaskDTO } from "@/core/model";
import { PRIO_NAMES, prioTier, quad, sev, SEV_NAMES, type FeasState, FEAS_LABEL } from "@/core/engine";

/* ---------- Icons (24px stroke set) ---------- */

const PATHS = {
  today: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  focus: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0-3.5a.5.5 0 1 0 0-1 .5.5 0 0 0 0 1z",
  deadlines: "M8 2v4M16 2v4M3.5 9h17M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm7 9v3l2 1",
  matrix: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  plus: "M12 5v14M5 12h14",
  play: "M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z",
  pause: "M8 5v14M16 5v14",
  check: "M5 12.5l4.5 4.5L19 7.5",
  x: "M6 6l12 12M18 6 6 18",
  chev: "M9 5l7 7-7 7",
  chevL: "M15 5l-7 7 7 7",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zm10 2-4.35-4.35",
  flame: "M12 22c4 0 7-2.7 7-6.8 0-3.9-2.6-6.4-4.3-8.7-.5 2-1.6 3.3-2.7 3.8C12.5 7 11 4.3 8.5 2.5 8.6 6 5 8.6 5 13.6 5 18.6 8 22 12 22z",
  target: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-4a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm0-4a1 1 0 1 0 0-2 1 1 0 0 0 0 2z",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-13v4l3 2",
  layers: "m12 3 9 5-9 5-9-5zm-9 9 9 5 9-5M3 16l9 5 9-5",
  bolt: "M13 2 4 14h7l-1 8 9-12h-7z",
  cal: "M8 2v4M16 2v4M3.5 9h17M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
  users: "M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zm10 9v-1.5a3.5 3.5 0 0 0-2.5-3.35M15 4.15a3.5 3.5 0 0 1 0 6.7",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3",
  edit: "M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16zM13.5 6.5l4 4",
  swap: "M4 8h14l-4-4M20 16H6l4 4",
  grip: "M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01",
  rest: "M17 8h1a4 4 0 0 1 0 8h-1M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4zM6 2v2M10 2v2M14 2v2",
  expand: "M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7",
  warn: "M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z",
  sound: "M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-11v6m0-9h.01",
  sun: "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4",
  download: "M12 3v12m0 0 4-4m-4 4-4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2",
  history: "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2",
  chart: "M4 20V11M10 20V5M16 20v-6M21 20H3",
  task: "M9 11l2 2 4-4M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20, className = "", filled = false }: { name: IconName; size?: number; className?: string; filled?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={name === "more" ? 3 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

/* ---------- Sheet: bottom sheet on phones, dialog on larger screens ---------- */

export function Sheet({
  title,
  onClose,
  children,
  footer,
  size = "md",
  description,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
  description?: string;
}) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null;
    const el = ref.current;
    const first = el?.querySelector<HTMLElement>("[data-autofocus]") ?? el;
    first?.focus({ preventScroll: true });
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        closeRef.current();
      }
      if (e.key === "Tab" && el) {
        const f = [...el.querySelectorAll<HTMLElement>("a,button,input,select,textarea,[tabindex]:not([tabindex='-1'])")].filter(
          (x) => !x.hasAttribute("disabled") && x.offsetParent !== null,
        );
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) {
          e.preventDefault();
          f[f.length - 1].focus();
        } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) {
          e.preventDefault();
          f[0].focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.({ preventScroll: true });
    };
  }, []);

  const width = size === "sm" ? "sm:max-w-md" : size === "lg" ? "sm:max-w-2xl" : "sm:max-w-xl";
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6">
      <div className="sheet-backdrop absolute inset-0" onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-t`}
        aria-describedby={description ? `${id}-d` : undefined}
        tabIndex={-1}
        className={`sheet relative flex max-h-[92dvh] w-full ${width} flex-col overflow-hidden rounded-t-3xl border border-line bg-bg-raised shadow-2xl outline-none sm:rounded-3xl`}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-line-strong sm:hidden" aria-hidden="true" />
        <header className="flex items-start gap-3 px-5 pb-2 pt-3 sm:px-6 sm:pt-5">
          <div className="min-w-0 flex-1">
            <h2 id={`${id}-t`} className="text-lg font-semibold tracking-tight">
              {title}
            </h2>
            {description && (
              <p id={`${id}-d`} className="hint mt-0.5">
                {description}
              </p>
            )}
          </div>
          <button type="button" onClick={onClose} className="btn btn-quiet btn-icon -mr-2 -mt-1" aria-label="Close">
            <Icon name="x" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-5 sm:px-6">{children}</div>
        {/* Bottom padding respects the phone's home bar but never drops below 0.75rem (the unlayered .safe-bottom used to zero it). */}
        {footer && (
          <footer className="flex flex-wrap gap-2 border-t border-line bg-bg-raised px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:justify-end sm:px-6 sm:pb-4 sm:pt-4 [&>*]:flex-1 sm:[&>*]:flex-none">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}

/* ---------- Tags ---------- */

export const P_COLORS = ["var(--p1)", "var(--p2)", "var(--p3)", "var(--p4)"];

export function PrioTag({ t, long = false }: { t: Pick<TaskDTO, "important" | "urgent">; long?: boolean }) {
  if (quad(t) === "ns") return <span className="tag">Unsorted</span>;
  const k = prioTier(t);
  return (
    <span className="tag" style={{ "--c": P_COLORS[k] } as React.CSSProperties}>
      P{k + 1}
      {long && ` · ${PRIO_NAMES[k]}`}
    </span>
  );
}

const SEV_COLORS: Record<string, string> = {
  emg: "var(--emergency)",
  urg: "var(--urgent)",
  upc: "var(--upcoming)",
  safe: "var(--safe)",
  done: "var(--accent)",
};

export function SevTag({ t, now = new Date() }: { t: TaskDTO; now?: Date }) {
  const s = sev(t, now);
  if (s === "none") return null;
  return (
    <span className="tag" style={{ "--c": SEV_COLORS[s] } as React.CSSProperties}>
      {SEV_NAMES[s]}
    </span>
  );
}

export const FEAS_COLORS: Record<FeasState, string> = { on: "var(--ok)", done: "var(--ok)", risk: "var(--warn)", no: "var(--bad)" };

export function FeasTag({ st, extra }: { st: FeasState; extra?: string }) {
  return (
    <span className="tag" style={{ "--c": FEAS_COLORS[st] } as React.CSSProperties}>
      {FEAS_LABEL[st]}
      {extra}
    </span>
  );
}

/* ---------- Progress ---------- */

/** Progress colours (independent of deadline urgency), as in the prototype. */
export function progColor(p: number) {
  return p >= 1 ? "#A78BFA" : p >= 0.8 ? "#5EEA8A" : p >= 0.6 ? "#FFD166" : p >= 0.4 ? "#FF9F43" : "#FF6B7A";
}

export function Progress({ value, label = "Progress", color }: { value: number; label?: string; color?: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div className="pbar" role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: `${pct}%`, ...(color ? { background: color } : {}) }} />
    </div>
  );
}

/* ---------- Misc ---------- */

export function Empty({ icon = "task", title, children }: { icon?: IconName; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line px-6 py-8 text-center">
      <span className="grid size-11 place-items-center rounded-full bg-accent-soft text-accent">
        <Icon name={icon} />
      </span>
      <p className="font-semibold">{title}</p>
      {children && <div className="hint max-w-sm">{children}</div>}
    </div>
  );
}

export function SectionTitle({ icon, children, count, action }: { icon?: IconName; children: ReactNode; count?: number; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center gap-2">
      {icon && <Icon name={icon} size={18} className="text-accent" />}
      <h2 className="text-base font-semibold tracking-tight">{children}</h2>
      {count !== undefined && count > 0 && <span className="tag">{count}</span>}
      {action && <div className="ml-auto">{action}</div>}
    </div>
  );
}

export function PlayButton({ label, onClick, size = "md" }: { label: string; onClick: () => void; size?: "md" | "lg" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`grid shrink-0 place-items-center rounded-full bg-primary text-white shadow-[0_6px_18px_-6px_var(--glow)] transition hover:bg-[#7a6bf0] active:scale-95 ${size === "lg" ? "size-16" : "size-11"}`}
    >
      <Icon name="play" size={size === "lg" ? 26 : 18} filled />
    </button>
  );
}

/** Colour behind frosted `.glass` cards so the blur has something to show. Parent needs `relative isolate`. */
export function GlassGlow({ className = "inset-x-0 -inset-y-4" }: { className?: string }) {
  return (
    <div className={`pointer-events-none absolute -z-10 ${className}`} aria-hidden="true">
      <div className="absolute left-0 top-4 size-56 rounded-full bg-[#6c4cf0]/25 blur-3xl" />
      <div className="absolute right-0 top-1/3 size-48 rounded-full bg-[#ff7ad9]/10 blur-3xl" />
      <div className="absolute bottom-6 left-1/4 size-52 rounded-full bg-[#ffb347]/8 blur-3xl" />
    </div>
  );
}

/** Small accent play button for task rows; fills in when its row (`group`) is hovered. */
export function MiniPlay({ label, onClick, ghost = false }: { label: string; onClick: () => void; ghost?: boolean }) {
  return (
    <button
      type="button"
      data-nodrag
      tabIndex={ghost ? -1 : undefined}
      aria-label={label}
      onClick={onClick}
      className="grid size-9 shrink-0 place-items-center rounded-full bg-accent/15 text-accent transition group-hover:bg-primary group-hover:text-white focus-visible:bg-primary focus-visible:text-white active:scale-95"
    >
      <Icon name="play" size={14} filled />
    </button>
  );
}

/**
 * Keeps the last value around for `ms` after it turns null, so a popup can play its exit
 * animation before unmounting. `leaving` is true during that window.
 */
export function usePresence<T>(value: T | null, ms = 180): { shown: T | null; leaving: boolean } {
  const [last, setLast] = useState(value);
  if (value !== null && value !== last) setLast(value);
  useEffect(() => {
    if (value !== null || last === null) return;
    const t = setTimeout(() => setLast(null), ms);
    return () => clearTimeout(t);
  }, [value, last, ms]);
  return { shown: value ?? last, leaving: value === null && last !== null };
}

/* ---------- Formatting ---------- */

export const timeOf = (iso: string | Date) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
export const dayShort = (ds: string) => new Date(`${ds}T00:00`).toLocaleDateString([], { month: "short", day: "numeric" });
export const dayLong = (ds: string) => new Date(`${ds}T00:00`).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
export const dayMed = (ds: string) => new Date(`${ds}T00:00`).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });

/** Options for HH:MM selects in 15-minute steps. */
export const TIME_SLOTS: Array<[string, string]> = Array.from({ length: 96 }, (_, i) => {
  const v = `${String(Math.floor(i / 4)).padStart(2, "0")}:${String((i % 4) * 15).padStart(2, "0")}`;
  return [v, new Date(2000, 0, 1, Math.floor(i / 4), (i % 4) * 15).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })];
});
