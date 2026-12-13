import type { CSSProperties } from "react";
import { LogoMark } from "@/components/logo";

// Decorative, scroll-driven pieces for the home page. All motion is CSS (see
// .merge in globals.css); without support they render in their final state.

const v = (vars: Record<string, string | number>) => vars as CSSProperties;

const TILES = [
  { fly: "fly-a", icon: "📊", name: "Deadlines.xlsx", lines: [80, 55, 70] },
  { fly: "fly-b", icon: "📝", name: "Notes", lines: [65, 85, 40] },
  { fly: "fly-c", icon: "⏱️", name: "Timer app", lines: [50, 75, 60] },
];

/** Three scattered tools fly together and become one Focusy card. */
export function MergeStory() {
  return (
    <div className="merge relative mx-auto grid h-64 max-w-md place-items-center md:col-span-2" aria-hidden="true">
      {TILES.map((t) => (
        <div
          key={t.name}
          className="merge-tile absolute left-1/2 top-1/2 w-40 rounded-2xl border border-accent/30 bg-card-2 p-3.5 shadow-[0_20px_50px_-15px_rgba(0,0,0,.8)] sm:w-44"
          style={v({ "--fly": t.fly })}
        >
          <p className="flex items-center gap-1.5 text-xs font-medium">
            <span>{t.icon}</span>
            {t.name}
          </p>
          {t.lines.map((w, i) => (
            <span key={i} className="mt-2 block h-1.5 rounded-full bg-line-strong" style={{ width: `${w}%` }} />
          ))}
        </div>
      ))}
      <div className="merge-card card-surface flex items-center gap-4 rounded-3xl px-6 py-5 shadow-[0_20px_60px_-20px_var(--glow)]">
        <LogoMark className="size-10" gradientId="merge-logo-grad" />
        <div>
          <p className="font-semibold">Focusy</p>
          <p className="text-sm text-muted">Tasks, deadlines and focus time. One place.</p>
        </div>
      </div>
    </div>
  );
}

