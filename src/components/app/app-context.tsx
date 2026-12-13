"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { AppState, OneThingDTO, TaskDTO, UserSettings } from "@/core/model";
import { dmin, fmt, ms, taskById, ymd, type World } from "@/core/engine";
import { api, type BlockCreate, type BlockUpdate, type TaskInput } from "@/lib/client-api";
import {
  leftMs,
  mvInit,
  mvStep,
  newId,
  sessMs,
  sessionStore,
  type FocusSession,
  type MoveCfg,
  type PendingLog,
} from "./session";
import { confetti } from "@/lib/confetti";
import { notify, play, unlockAudio } from "./sound";

/* ---------- Modals ---------- */

export type Modal =
  | { kind: "task"; id?: string; pre?: Partial<TaskDTO> & { sched?: "backlog" | "flex" | "regular" } }
  | { kind: "picker" }
  | { kind: "detail"; id: string }
  | { kind: "block"; id?: string; day?: string; taskId?: string; startAt?: string; min?: number }
  | { kind: "review"; id: string }
  | { kind: "feasibility" }
  | { kind: "prio"; day: string }
  | { kind: "log"; taskId: string; blockId?: string; min?: number }
  | { kind: "switch"; taskId: string; blockId?: string; min?: number }
  | { kind: "confirm"; title: string; body: string; confirmLabel: string; danger?: boolean; onConfirm: () => void | Promise<void> };

export type Toast = { id: number; text: string; tone?: "error"; undo?: () => void; leaving?: boolean };

/* ---------- Context ---------- */

type FocusStart = { taskId: string; blockId?: string | null; min?: number };

type Ctx = {
  state: AppState;
  world: World;
  settings: Required<Pick<UserSettings, "weekStart" | "climbBreak">> & UserSettings;
  move: MoveCfg;
  sound: { mute: boolean; vol: number };
  session: ReturnType<typeof sessionStore.get>;
  today: string;
  modal: Modal | null;
  open: (m: Modal) => void;
  close: () => void;
  toasts: Toast[];
  toast: (text: string, opts?: { undo?: () => void; tone?: "error" }) => void;
  dismissToast: (id: number) => void;
  refresh: () => Promise<void>;
  saving: boolean;
  /* data */
  createTask: (input: TaskInput & { title: string }) => Promise<TaskDTO | null>;
  updateTask: (id: string, input: TaskInput, msg?: string) => Promise<boolean>;
  toggleDone: (id: string) => void;
  deleteTask: (id: string) => void;
  setOneThing: (day: string, taskId: string, extra?: Partial<Omit<OneThingDTO, "day" | "taskId">>) => Promise<void>;
  clearOneThing: (day: string) => Promise<void>;
  changeBlocks: (input: { create?: BlockCreate[]; update?: BlockUpdate[]; delete?: string[] }, msg?: string, undo?: () => void) => Promise<boolean>;
  logWork: (taskId: string, minutes: number, blockId?: string) => Promise<void>;
  setDayPlan: (day: string, rank: string[]) => void;
  updateSettings: (patch: Partial<UserSettings>) => void;
  /* focus */
  oneThingId: string | null;
  startFocus: (o: FocusStart) => void;
  pause: () => void;
  resume: () => void;
  adjust: (addMin: number) => void;
  finish: (full: boolean) => Promise<void>;
  discard: () => void;
  moveAction: (a: "start" | "snooze" | "skip" | "resume") => void;
  climbAction: (a: "skip" | "end" | "resume") => void;
  undoLast: () => Promise<void>;
  goFocus: (view?: "one" | "day" | "week", day?: string) => void;
};

const AppCtx = createContext<Ctx | null>(null);

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp must be used inside <AppProvider>.");
  return c;
}

/** Current time, re-rendering every `every` ms. */
export function useNow(every = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const id = setInterval(tick, every);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [every]);
  return now;
}

export function AppProvider({ initial, children }: { initial: AppState; children: ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState(initial);
  const [modal, setModal] = useState<Modal | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [saving, setSaving] = useState(false);
  const session = useSyncExternalStore(sessionStore.subscribe, sessionStore.get, sessionStore.getServer);
  const now = useNow(60_000);
  const today = ymd(new Date(now));
  const toastId = useRef(0);

  const world = useMemo<World>(() => ({ tasks: state.tasks, blocks: state.blocks }), [state.tasks, state.blocks]);
  const settings = useMemo(() => ({ weekStart: 1 as const, climbBreak: 3, ...state.settings }), [state.settings]);
  const move = useMemo<MoveCfg>(() => ({ on: true, every: 40, breakSec: 60, ...state.settings.movement }), [state.settings.movement]);
  const sound = useMemo(() => ({ mute: false, vol: 70, ...state.settings.sound }), [state.settings.sound]);

  // Toasts are marked leaving first so they can animate out, then removed.
  const dismissToast = useCallback((id: number) => {
    setToasts((t) => t.map((x) => (x.id === id ? { ...x, leaving: true } : x)));
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 180);
  }, []);
  const toast = useCallback(
    (text: string, opts?: { undo?: () => void; tone?: "error" }) => {
      const id = ++toastId.current;
      setToasts((t) => [...t.slice(-2), { id, text, ...opts }]);
      setTimeout(() => dismissToast(id), opts?.undo ? 7000 : 4500);
    },
    [dismissToast],
  );

  const refresh = useCallback(async () => {
    try {
      setState(await api.state());
    } catch {
      /* keep what we have; the next action retries */
    }
  }, []);

  /** Optimistic change, then the API call, then a fresh copy of the server state. */
  const run = useCallback(
    async (optimistic: ((s: AppState) => AppState) | null, call: () => Promise<unknown>, msg?: string, undo?: () => void) => {
      if (optimistic) setState(optimistic);
      setSaving(true);
      try {
        await call();
        if (msg) toast(msg, { undo });
        return true;
      } catch (e) {
        toast(e instanceof Error ? e.message : "Couldn't save. Check your connection.", { tone: "error" });
        return false;
      } finally {
        await refresh();
        setSaving(false);
      }
    },
    [refresh, toast],
  );

  /* ---------- Data actions ---------- */

  const createTask = useCallback(
    async (input: TaskInput & { title: string }) => {
      setSaving(true);
      try {
        const { task } = await api.createTask(input);
        await refresh();
        return task;
      } catch (e) {
        toast(e instanceof Error ? e.message : "Couldn't save the task.", { tone: "error" });
        return null;
      } finally {
        setSaving(false);
      }
    },
    [refresh, toast],
  );

  const patchTask = (id: string, input: TaskInput) => (s: AppState) => ({
    ...s,
    tasks: s.tasks.map((t) => (t.id === id ? ({ ...t, ...input } as TaskDTO) : t)),
  });

  const updateTask = useCallback(
    (id: string, input: TaskInput, msg?: string) => run(patchTask(id, input), () => api.updateTask(id, input), msg),
    [run],
  );

  const toggleDone = useCallback(
    (id: string) => {
      const t = state.tasks.find((x) => x.id === id);
      if (!t) return;
      const status = t.status === "done" ? "open" : "done";
      if (status === "done") confetti();
      void run(
        patchTask(id, { status }),
        () => api.updateTask(id, { status }),
        status === "done" ? "Marked done" : "Moved back to open",
        () => void run(patchTask(id, { status: t.status }), () => api.updateTask(id, { status: t.status })),
      );
    },
    [run, state.tasks],
  );

  const deleteTask = useCallback(
    (id: string) => {
      void run(
        (s) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== id) }),
        () => api.deleteTask(id),
        "Task deleted",
        () => void run(null, () => api.restoreTask(id), "Task restored"),
      );
    },
    [run],
  );

  const setOneThing = useCallback(
    async (day: string, taskId: string, extra?: Partial<Omit<OneThingDTO, "day" | "taskId">>) => {
      const pv = state.prio[day];
      const same = pv?.taskId === taskId;
      const value: OneThingDTO = {
        day,
        taskId,
        purpose: extra?.purpose ?? (same ? pv.purpose : ""),
        start: extra?.start ?? (same ? pv.start : ""),
        end: extra?.end ?? (same ? pv.end : ""),
        status: extra?.status ?? (same ? pv.status : "ns"),
      };
      await run(
        (s) => ({ ...s, prio: { ...s.prio, [day]: value } }),
        () => api.setOneThing(day, { taskId, purpose: value.purpose, start: value.start, end: value.end, status: value.status }),
      );
    },
    [run, state.prio],
  );

  const clearOneThing = useCallback(
    async (day: string) => {
      await run(
        (s) => {
          const prio = { ...s.prio };
          delete prio[day];
          return { ...s, prio };
        },
        () => api.clearOneThing(day),
      );
    },
    [run],
  );

  const changeBlocks = useCallback(
    (input: { create?: BlockCreate[]; update?: BlockUpdate[]; delete?: string[] }, msg?: string, undo?: () => void) =>
      run(
        (s) => ({
          ...s,
          blocks: s.blocks
            .filter((b) => !input.delete?.includes(b.id))
            .map((b) => {
              const u = input.update?.find((x) => x.id === b.id);
              return u ? { ...b, ...u } : b;
            }),
        }),
        () => api.blocks(input),
        msg,
        undo,
      ),
    [run],
  );

  const logWork = useCallback(
    async (taskId: string, minutes: number, blockId?: string) => {
      await run(null, () => api.logWork(taskId, { minutes, source: "manual", blockId, clientId: newId() }), `Logged ${fmt(minutes)}`);
    },
    [run],
  );

  const setDayPlan = useCallback(
    (day: string, rank: string[]) => void run((s) => ({ ...s, dplan: { ...s.dplan, [day]: rank } }), () => api.setDayPlan(day, rank)),
    [run],
  );

  const updateSettings = useCallback(
    (patch: Partial<UserSettings>) =>
      void run(
        (s) => ({
          ...s,
          settings: {
            ...s.settings,
            ...patch,
            movement: { ...s.settings.movement, ...patch.movement },
            sound: { ...s.settings.sound, ...patch.sound },
            journey: { ...s.settings.journey, ...patch.journey },
          },
        }),
        () => api.updateSettings(patch),
      ),
    [run],
  );

  /* ---------- Focus sessions ---------- */

  const oneThingId = useMemo(() => {
    const p = state.prio[today];
    const t = p && taskById(world, p.taskId);
    return t && t.status === "open" ? t.id : null;
  }, [state.prio, today, world]);

  const goFocus = useCallback(
    (view: "one" | "day" | "week" = "one", day?: string) => {
      router.push(`/dashboard/focus?v=${view}${day ? `&d=${day}` : ""}`);
    },
    [router],
  );

  const startFocus = useCallback(
    ({ taskId, blockId, min }: FocusStart) => {
      unlockAudio();
      const cur = sessionStore.get().session;
      if (cur) {
        if (cur.taskId === taskId) return goFocus("one");
        setModal({ kind: "switch", taskId, blockId: blockId ?? undefined, min });
        return;
      }
      const t = taskById(world, taskId);
      if (!t) return;
      const b = blockId ? state.blocks.find((x) => x.id === blockId && x.status === "planned") : undefined;
      const n = Date.now();
      const dur =
        min ?? (b ? (ms(b.startAt) > n ? dmin(b) : Math.max(5, Math.ceil((ms(b.endAt) - n) / 6e4))) : t.plan?.sessionMin || 25);
      const z: FocusSession = {
        id: newId(),
        taskId,
        title: t.title,
        blockId: b?.id ?? null,
        startedAt: new Date(n).toISOString(),
        plannedMs: dur * 6e4,
        elapsed: 0,
        resumedAt: n,
        mv: { state: "idle", base: 0, next: move.every * 6e4 },
      };
      sessionStore.set({ session: z, climbBreak: null, one: { taskId, min: dur }, lastDone: null, hiddenChip: null });
      setModal(null);
      goFocus("one");
    },
    [goFocus, move.every, state.blocks, world],
  );

  const pause = useCallback(() => {
    const z = sessionStore.get().session;
    if (!z?.resumedAt) return;
    sessionStore.set({ session: { ...z, elapsed: sessMs(z), resumedAt: null } });
  }, []);

  const resume = useCallback(() => {
    const z = sessionStore.get().session;
    if (!z || z.resumedAt) return;
    unlockAudio();
    const now = Date.now();
    const fresh = z.mv.state === "break" || z.mv.state === "ready";
    sessionStore.set({
      session: { ...z, resumedAt: now, mv: fresh ? { state: "idle", base: z.elapsed, next: z.elapsed + move.every * 6e4 } : z.mv },
    });
  }, [move.every]);

  const adjust = useCallback((addMin: number) => {
    const z = sessionStore.get().session;
    if (!z) return;
    sessionStore.set({ session: { ...z, plannedMs: Math.max(Math.ceil(sessMs(z) / 6e4) + 1, z.plannedMs / 6e4 + addMin) * 6e4 } });
  }, []);

  /** Sends finished sessions to the server; keeps any that fail for a later retry. */
  const flush = useCallback(async () => {
    let saved = 0;
    for (const log of sessionStore.get().pending) {
      try {
        const r = await api.logWork(log.taskId, {
          minutes: log.minutes,
          source: "timer",
          blockId: log.blockId ?? undefined,
          startedAt: log.startedAt,
          endedAt: log.endedAt,
          clientId: log.clientId,
        });
        sessionStore.set((s) => ({
          pending: s.pending.filter((p) => p.clientId !== log.clientId),
          lastDone: s.lastDone?.sessionId === log.clientId ? { ...s.lastDone, logId: r.logId } : s.lastDone,
        }));
        saved++;
      } catch {
        /* stays pending */
      }
    }
    if (saved) await refresh();
    return saved;
  }, [refresh]);

  /** When logged work reaches the estimate, future unstarted auto sessions are cleared (manual and completed ones stay). */
  const settleWorkload = useCallback(
    async (t: TaskDTO, beforeMin: number) => {
      const fresh = await api.state().catch(() => null);
      if (!fresh) return;
      const nt = fresh.tasks.find((x) => x.id === t.id);
      if (!nt || !(nt.estMin > 0) || nt.doneMin < nt.estMin || beforeMin >= nt.estMin) return setState(fresh);
      const gone = fresh.blocks.filter(
        (b) => b.taskId === t.id && b.origin === "auto" && !b.locked && b.status === "planned" && ms(b.startAt) > Date.now(),
      );
      if (gone.length) await api.blocks({ delete: gone.map((b) => b.id) }).catch(() => {});
      await refresh();
      toast(`Planned workload complete ✓${gone.length ? ` · ${gone.length} upcoming session${gone.length > 1 ? "s" : ""} cleared` : ""}`);
    },
    [refresh, toast],
  );

  const finish = useCallback(
    async (full: boolean) => {
      const s = sessionStore.get();
      const z = s.session;
      if (!z) return;
      const t = taskById(world, z.taskId);
      const endAt = full && z.resumedAt ? z.resumedAt + (z.plannedMs - z.elapsed) : Date.now();
      const m = Math.round((full ? z.plannedMs : Math.min(z.plannedMs, sessMs(z))) / 6e4);
      const fresh = Date.now() - endAt < 90_000;
      const before = t?.doneMin ?? 0;
      const est = t?.estMin ?? 0;
      const summit = est > 0 && before + m >= est;
      const pending: PendingLog[] =
        m >= 1
          ? [
              ...s.pending,
              {
                taskId: z.taskId,
                blockId: z.blockId,
                minutes: m,
                startedAt: z.startedAt,
                endedAt: new Date(Math.max(endAt, Date.parse(z.startedAt) + 60_000)).toISOString(),
                clientId: z.id,
              },
            ]
          : s.pending;
      if (m >= 1) confetti(undefined, summit ? 60 : 30);
      const cbMs = settings.climbBreak * 6e4;
      sessionStore.set({
        session: null,
        pending,
        lastDone: m >= 1 ? { sessionId: z.id, taskId: z.taskId, title: z.title, minutes: m, logId: null, at: Date.now() } : null,
        climbBreak:
          m >= 1 && est > 0 && !summit
            ? { taskId: z.taskId, state: cbMs ? "break" : "ready", start: Date.now(), end: Date.now() + cbMs, ms: cbMs }
            : null,
      });
      if (m < 1) {
        toast("Less than a minute focused, so nothing was logged.");
        return;
      }
      if (fresh) play(summit ? "win" : "done", sound);
      notify(full ? "Focus session complete" : "Focus session saved", `${z.title} · ${m} min logged`);
      const saved = await flush();
      if (!saved) toast(`${fmt(m)} saved on this device. It will sync when the connection is back.`);
      else if (t) await settleWorkload(t, before);
    },
    [flush, settings.climbBreak, settleWorkload, sound, toast, world],
  );

  const discard = useCallback(() => {
    sessionStore.set({ session: null });
    toast("Session discarded. Nothing was logged.");
  }, [toast]);

  const undoLast = useCallback(async () => {
    const d = sessionStore.get().lastDone;
    if (!d) return;
    sessionStore.set((s) => ({ lastDone: null, climbBreak: null, pending: s.pending.filter((p) => p.clientId !== d.sessionId) }));
    if (d.logId) await run(null, () => api.deleteWorkLog(d.logId!), "Session removed from your log");
  }, [run]);

  const moveAction = useCallback(
    (a: "start" | "snooze" | "skip" | "resume") => {
      const z = sessionStore.get().session;
      if (!z) return;
      const now = Date.now();
      const f = sessMs(z, now);
      if (a === "start")
        sessionStore.set({
          session: {
            ...z,
            elapsed: f,
            resumedAt: null,
            mv: { ...z.mv, state: "break", breakMs: move.breakSec * 1e3, breakEnd: now + move.breakSec * 1e3 },
          },
        });
      else if (a === "snooze") sessionStore.set({ session: { ...z, mv: { ...z.mv, state: "idle", next: f + 10 * 6e4 } } });
      else if (a === "skip") sessionStore.set({ session: { ...z, mv: { state: "idle", base: f, next: f + move.every * 6e4 } } });
      else resume();
    },
    [move.breakSec, move.every, resume],
  );

  const climbAction = useCallback(
    (a: "skip" | "end" | "resume") => {
      const c = sessionStore.get().climbBreak;
      if (!c) return;
      if (a === "skip") sessionStore.set({ climbBreak: { ...c, state: "ready", end: Date.now() } });
      else if (a === "end") sessionStore.set({ climbBreak: null, lastDone: null });
      else {
        sessionStore.set({ climbBreak: null });
        startFocus({ taskId: c.taskId, min: sessionStore.get().one?.min });
      }
    },
    [startFocus],
  );

  /* Ticker: session end, movement reminders, climb breaks. Runs once a second. */
  const tickRef = useRef<() => void>(() => {});
  useEffect(() => {
    tickRef.current = () => {
      const s = sessionStore.get();
      const n = Date.now();
      const z = s.session;
      if (z) {
        if (z.resumedAt && leftMs(z, n) === 0) return void finish(true);
        const cur = z.mv ?? mvInit(z, move, n);
        const { mv, events } = mvStep({ ...z, mv: cur }, n, move);
        if (events.length || !z.mv) sessionStore.set({ session: { ...z, mv } });
        if (events.includes("prompt")) {
          play("move", sound);
          notify("Time to move!", "Take a short walk, stretch, and refresh your mind.");
        }
        if (events.includes("breakEnd")) {
          play("brk", sound);
          notify("Break complete", "Ready to focus again?");
        }
      }
      const c = s.climbBreak;
      if (c && c.state === "break" && n >= c.end) {
        sessionStore.set({ climbBreak: { ...c, state: "ready" } });
        if (n - c.end < 90_000) play("brk", sound);
        notify("Break over", "Ready to resume your climb?");
      }
    };
  });
  useEffect(() => {
    const id = setInterval(() => tickRef.current(), 1000);
    const vis = () => tickRef.current();
    document.addEventListener("visibilitychange", vis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", vis);
    };
  }, []);

  /* Retry unsynced sessions on load and when the network returns. */
  useEffect(() => {
    const retry = () => {
      if (sessionStore.get().pending.length) void flush();
    };
    retry();
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [flush]);

  /* Refresh when the tab comes back, so other devices' changes appear. */
  useEffect(() => {
    const onVis = () => document.visibilityState === "visible" && void refresh();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [refresh]);

  const value: Ctx = {
    state,
    world,
    settings,
    move,
    sound,
    session,
    today,
    modal,
    open: setModal,
    close: () => setModal(null),
    toasts,
    toast,
    dismissToast,
    refresh,
    saving,
    createTask,
    updateTask,
    toggleDone,
    deleteTask,
    setOneThing,
    clearOneThing,
    changeBlocks,
    logWork,
    setDayPlan,
    updateSettings,
    oneThingId,
    startFocus,
    pause,
    resume,
    adjust,
    finish,
    discard,
    moveAction,
    climbAction,
    undoLast,
    goFocus,
  };

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
