"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { openTasks } from "@/core/engine";
import { LogoMark } from "@/components/logo";
import { clock, leftMs, sessionStore } from "./session";
import { useApp, useNow } from "./app-context";
import { Icon, usePresence, type IconName } from "./ui";
import { ModalHost } from "./modals";
import { Onboarding } from "./onboarding";
import { SidebarStats } from "./sidebar-stats";

const NAV: Array<{ href: string; label: string; icon: IconName; wide?: boolean }> = [
  { href: "/dashboard", label: "Today", icon: "today" },
  { href: "/dashboard/focus", label: "Focus", icon: "focus" },
  { href: "/dashboard/deadlines", label: "Deadlines", icon: "deadlines" },
  { href: "/dashboard/matrix", label: "Matrix", icon: "matrix" },
  { href: "/dashboard/insights", label: "Insights", icon: "chart", wide: true },
  { href: "/dashboard/more", label: "More", icon: "more" },
];

function useTheme(pref: "auto" | "light" | "dark" | undefined) {
  const [sys, setSys] = useState<"light" | "dark">("dark");
  useEffect(() => {
    const m = window.matchMedia("(prefers-color-scheme: light)");
    const on = () => setSys(m.matches ? "light" : "dark");
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return pref === "light" || pref === "dark" ? pref : pref === "auto" ? sys : "dark";
}

export function AppShell({ children }: { children: ReactNode }) {
  const app = useApp();
  const pathname = usePathname();
  const theme = useTheme(app.settings.theme);
  const isActive = (href: string) => (href === "/dashboard" ? pathname === href : pathname.startsWith(href));
  const count = openTasks(app.world).length;

  // Keyboard: "n" adds a task, "/" searches deadlines (handled there).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || /input|textarea|select/i.test(el.tagName) || el.isContentEditable) return;
      if (e.key === "n" && !app.modal) {
        e.preventDefault();
        app.open({ kind: "task" });
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [app]);

  return (
    <div className="app-root min-h-dvh md:flex" data-theme={theme}>
      {/* Sidebar: tablets and up */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line px-4 py-6 md:flex lg:w-64">
        <Link href="/dashboard" className="mb-8 flex items-center gap-2.5 px-2" aria-label="Focusy, Today">
          <LogoMark className="size-7" gradientId="logo-grad-app" />
          <span className="text-xl font-semibold leading-none tracking-tight">Focusy</span>
        </Link>
        <nav aria-label="Main" className="flex flex-col gap-1">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={isActive(n.href) ? "page" : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${
                isActive(n.href) ? "bg-accent-soft text-text" : "text-muted hover:bg-accent-soft/60 hover:text-text"
              }`}
            >
              <Icon name={n.icon} className={isActive(n.href) ? "text-accent" : ""} />
              {n.label}
            </Link>
          ))}
        </nav>
        <button type="button" onClick={() => app.open({ kind: "task" })} className="btn btn-primary btn-glass mt-6 w-full">
          <Icon name="plus" size={18} /> Add task
        </button>
        <SidebarStats />
        <div className="mt-auto space-y-2 px-2 text-xs text-muted">
          <p className="flex items-center gap-2">
            <span className="size-1.5 rounded-full bg-upcoming" aria-hidden="true" />
            Preview build, no sign-in yet
          </p>
          <Link href="/" className="inline-block py-1 hover:text-text">
            ← Focusy website
          </Link>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Top bar: phones */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-bg/85 px-4 backdrop-blur-xl md:hidden">
          <Link href="/dashboard" className="flex items-center gap-2 font-semibold" aria-label="Focusy, Today">
            <LogoMark className="size-7" gradientId="logo-grad-app-m" />
            Focusy
          </Link>
          <span className="ml-auto text-[11px] text-upcoming">Dev preview</span>
        </header>

        <SessionBar />

        <main id="main" className="mx-auto w-full max-w-6xl px-4 pb-32 pt-5 sm:px-6 md:pb-16 md:pt-8 lg:px-10">
          {children}
        </main>
      </div>

      {/* Floating add button: phones */}
      <button
        type="button"
        onClick={() => app.open({ kind: "task" })}
        className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-30 grid size-14 place-items-center rounded-2xl bg-primary text-white shadow-[0_10px_30px_-8px_var(--glow)] active:scale-95 md:hidden"
        aria-label={`Add task (${count} open)`}
      >
        <Icon name="plus" size={26} />
      </button>

      {/* Bottom tabs: phones */}
      <nav
        aria-label="Main"
        className="safe-bottom fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-bg/90 backdrop-blur-xl md:hidden"
      >
        {NAV.filter((n) => !n.wide).map((n) => (
          <Link
            key={n.href}
            href={n.href}
            aria-current={isActive(n.href) ? "page" : undefined}
            className={`flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium ${isActive(n.href) ? "text-accent" : "text-muted"}`}
          >
            <Icon name={n.icon} size={22} />
            {n.label}
          </Link>
        ))}
      </nav>

      <MovePrompt />
      <Toasts />
      <ModalHost />
      <Onboarding />
    </div>
  );
}

/** Running-session chip shown on every screen except One Thing Mode. */
function SessionBar() {
  const app = useApp();
  const pathname = usePathname();
  const now = useNow(1000);
  const z = app.session.session;
  // The Focus page shows its own timer (in the scene, or as a chip beside the view tabs), so the bar would only push the layout down there.
  if (!z || pathname === "/dashboard/focus" || app.session.hiddenChip === z.id) return null;
  const m = z.mv?.state;
  const label =
    m === "break" ? `Movement break · ${clock((z.mv.breakEnd ?? 0) - now)}` : m === "ready" ? "Ready to resume" : clock(leftMs(z, now));
  return (
    <div className="sticky top-14 z-20 border-b border-line bg-bg-raised/90 backdrop-blur-xl md:top-0">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2 sm:px-6 lg:px-10">
        <span className={`size-2 shrink-0 rounded-full ${z.resumedAt ? "animate-pulse bg-[var(--ok)]" : "bg-muted"}`} aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{z.title}</span>
        <b className="font-mono text-sm tabular-nums">{z.resumedAt || m ? label : `${label} · paused`}</b>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => app.goFocus("one")}>
          Open
        </button>
        <button
          type="button"
          className="btn btn-quiet btn-icon !size-9 !min-h-9"
          aria-label="Hide timer chip"
          onClick={() => sessionStore.set({ hiddenChip: z.id })}
        >
          <Icon name="x" size={16} />
        </button>
      </div>
    </div>
  );
}

function MovePrompt() {
  const app = useApp();
  const now = useNow(5000);
  const live = app.session.session;
  const { shown: z, leaving } = usePresence(live?.mv?.state === "prompt" ? live : null);
  if (!z) return null;
  const m = Math.max(1, Math.round((z.elapsed + (z.resumedAt ? now - z.resumedAt : 0) - z.mv.base) / 6e4));
  return (
    <div
      className={`fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-md md:bottom-6 ${leaving ? "toast-leave pointer-events-none" : "[animation:toast-in_.22s_cubic-bezier(.2,.8,.2,1)]"}`}
      role="alertdialog"
      aria-label="Time to move"
    >
      <div className="panel p-5 shadow-2xl">
        <p className="text-base font-semibold">Time to move</p>
        <p className="hint mt-1">You&rsquo;ve been focusing for {m} minutes. A short movement break can help you feel refreshed.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary flex-1" onClick={() => app.moveAction("start")}>
            Start break
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => app.moveAction("snooze")}>
            Snooze 10 min
          </button>
          <button type="button" className="btn btn-quiet" onClick={() => app.moveAction("skip")}>
            Skip
          </button>
        </div>
      </div>
    </div>
  );
}

function Toasts() {
  const { toasts, dismissToast } = useApp();
  return (
    <div
      className="pointer-events-none fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[70] flex flex-col items-center gap-2 md:bottom-6 md:left-auto md:right-6 md:items-end"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.tone === "error" ? "alert" : "status"}
          className={`pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl border px-4 py-3 text-sm shadow-xl ${t.leaving ? "toast-leave" : "[animation:toast-in_.2s_ease]"} ${
            t.tone === "error" ? "border-[var(--bad)]/40 bg-bg-raised text-[var(--bad)]" : "border-line-strong bg-bg-raised"
          }`}
        >
          <span className="flex-1">{t.text}</span>
          {t.undo && (
            <button
              type="button"
              className="font-semibold text-accent hover:underline"
              onClick={() => {
                t.undo!();
                dismissToast(t.id);
              }}
            >
              Undo
            </button>
          )}
          <button type="button" className="text-muted hover:text-text" aria-label="Dismiss" onClick={() => dismissToast(t.id)}>
            <Icon name="x" size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}
