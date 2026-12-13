"use client";

/**
 * Focus session state on this device (the prototype's S.sess, S.cbrk and S.one).
 * Kept in localStorage so the timer survives reloads, navigation and a sleeping
 * tab. Time is always computed from wall-clock timestamps, never by counting ticks.
 */

export type MoveState = { state: "idle" | "prompt" | "break" | "ready"; base: number; next: number; promptAt?: number; breakMs?: number; breakEnd?: number };

export type FocusSession = {
  id: string;
  taskId: string;
  title: string;
  blockId: string | null;
  startedAt: string;
  plannedMs: number;
  /** Focus time banked before the current run. */
  elapsed: number;
  /** Epoch ms the current run started; null while paused or on a break. */
  resumedAt: number | null;
  mv: MoveState;
};

/** Break between climb sessions. */
export type ClimbBreak = { taskId: string; state: "break" | "ready"; start: number; end: number; ms: number };

/** A finished session waiting to be saved; kept until the server confirms. */
export type PendingLog = {
  taskId: string;
  blockId: string | null;
  minutes: number;
  startedAt: string;
  endedAt: string;
  clientId: string;
};

/** The last finished session, for the "saved" card and Undo. */
export type LastDone = { sessionId: string; taskId: string; title: string; minutes: number; logId: string | null; at: number };

type Store = {
  session: FocusSession | null;
  pending: PendingLog[];
  climbBreak: ClimbBreak | null;
  /** Task and session length chosen in One Thing mode. */
  one: { taskId: string; min?: number } | null;
  lastDone: LastDone | null;
  /** Session id whose floating chip the user hid. */
  hiddenChip: string | null;
};

const KEY = "focusy.focus.v2";
const EVENT = "focusy:session";
const EMPTY: Store = { session: null, pending: [], climbBreak: null, one: null, lastDone: null, hiddenChip: null };

let cacheRaw: string | null | undefined;
let cacheVal: Store = EMPTY;

function read(): Store {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return EMPTY;
  }
  if (raw === cacheRaw) return cacheVal;
  cacheRaw = raw;
  try {
    cacheVal = raw ? { ...EMPTY, ...(JSON.parse(raw) as Partial<Store>) } : EMPTY;
  } catch {
    cacheVal = EMPTY;
  }
  return cacheVal;
}

export const sessionStore = {
  get: read,
  getServer: () => EMPTY,
  set(patch: Partial<Store> | ((s: Store) => Partial<Store>)) {
    const cur = read();
    const next = { ...cur, ...(typeof patch === "function" ? patch(cur) : patch) };
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* storage full or blocked: state still updates for this page */
    }
    cacheRaw = undefined;
    window.dispatchEvent(new Event(EVENT));
  },
  subscribe(cb: () => void) {
    const onStorage = (e: StorageEvent) => e.key === KEY && cb();
    window.addEventListener(EVENT, cb);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(EVENT, cb);
      window.removeEventListener("storage", onStorage);
    };
  },
};

export const sessMs = (z: FocusSession, now = Date.now()) => z.elapsed + (z.resumedAt ? now - z.resumedAt : 0);
export const leftMs = (z: FocusSession, now = Date.now()) => Math.max(0, z.plannedMs - sessMs(z, now));

export function clock(msLeft: number) {
  const total = Math.max(0, Math.ceil(msLeft / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h ? `${h}:` : ""}${String(m).padStart(h ? 2 : 1, "0")}:${String(s).padStart(2, "0")}`;
}

/* ---------- Movement breaks (pure state machine from the prototype) ---------- */

export type MoveCfg = { on: boolean; every: number; breakSec: number };

export function mvInit(z: FocusSession, cfg: MoveCfg, now = Date.now()): MoveState {
  const f = sessMs(z, now);
  return { state: "idle", base: f, next: f + cfg.every * 6e4 };
}

/** Advances the movement state; returns the events that happened. */
export function mvStep(z: FocusSession, now: number, cfg: MoveCfg): { mv: MoveState; events: Array<"prompt" | "breakEnd"> } {
  const m = { ...z.mv };
  const events: Array<"prompt" | "breakEnd"> = [];
  if (m.state === "break" && m.breakEnd && now >= m.breakEnd) {
    m.state = "ready";
    events.push("breakEnd");
    return { mv: m, events };
  }
  if (!cfg.on && m.state === "prompt") m.state = "idle";
  if (cfg.on && m.state === "idle" && z.resumedAt) {
    const f = sessMs(z, now);
    if (f >= m.next) {
      if (z.plannedMs - f > 5 * 6e4) {
        m.state = "prompt";
        m.promptAt = now;
        events.push("prompt");
      } else m.next = f + cfg.every * 6e4;
    }
  }
  return { mv: m, events };
}

export const newId = () => crypto.randomUUID();
