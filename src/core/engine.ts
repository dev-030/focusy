import type { BlockDTO, ScheduleMode, TaskDTO, TaskPlan } from "./model";

/**
 * Focusy planning engine, ported from the prototype (Material/Focusy/index.html,
 * <script id="engine">). Pure: every function takes the data and the current time,
 * and nothing here edits a task, a block or a deadline.
 *
 * Times are local to the device running it, like the prototype.
 *
 * Not ported: priority displacement (moving lower-priority auto sessions). In the
 * prototype it only runs when a hidden legacy switch fills the calendar
 * automatically, which the app never enables.
 */

export type World = { tasks: TaskDTO[]; blocks: BlockDTO[] };

/* ---------- Dates ---------- */

export const pad = (n: number) => String(n).padStart(2, "0");
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDays = (s: string, n: number) => {
  const [a, b, c] = s.split("-").map(Number);
  return ymd(new Date(a, b - 1, c + n));
};
export const dayNum = (s: string) => {
  const [a, b, c] = s.split("-").map(Number);
  return Date.UTC(a, b - 1, c) / 864e5;
};
export const hmN = (v: string) => {
  const [a, b] = v.split(":").map(Number);
  return a * 60 + b;
};
/** Local Date for day `ds` at "HH:MM" plus `add` minutes. */
export const at = (ds: string, hm: string, add = 0) => {
  const [a, b, c] = ds.split("-").map(Number);
  const [h, m] = hm.split(":").map(Number);
  return new Date(a, b - 1, c, h, m + add);
};
export const dowOf = (ds: string) => new Date(`${ds}T00:00`).getDay();
export const ms = (iso: string) => +new Date(iso);
export const dmin = (b: { startAt: string; endAt: string }) => Math.round((ms(b.endAt) - ms(b.startAt)) / 6e4);
export const today = (now = new Date()) => ymd(now);
/** Current time, for event handlers (keeps render functions pure). */
export const nowMs = () => Date.now();
export const daysLeft = (s: string, now = new Date()) => dayNum(s) - dayNum(ymd(now));

/** "1h 30m", "45m". */
export const fmt = (m: number) => {
  m = Math.round(m);
  return m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}` : `${m}m`;
};

/** "Dec 9" and "11:00 PM" for explanations shown to people. */
const fd = (s: string) => new Date(`${s}T00:00`).toLocaleDateString([], { month: "short", day: "numeric" });
const fhm = (v: string) => at("2000-01-01", v).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

export const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/* ---------- Tasks ---------- */

export const isOpen = (t: TaskDTO) => t.status === "open";
export const openTasks = (w: World) => w.tasks.filter(isOpen);
export const taskById = (w: World, id: string | null | undefined) => (id ? w.tasks.find((t) => t.id === id) : undefined);
/** True once a task has any workload or scheduling data (the prototype's `t.plan`). */
export const hasPlan = (t: TaskDTO) => !!t.plan || t.estMin > 0 || t.doneMin > 0;
export const remaining = (t: TaskDTO) => (t.estMin > 0 ? Math.max(0, t.estMin - t.doneMin) : null);
export const progress = (t: TaskDTO) => (t.status === "done" ? 1 : t.estMin > 0 ? Math.min(1, t.doneMin / t.estMin) : 0);

/* ---------- Scheduling modes ----------
   backlog: never places sessions. flex ("When time allows"): only SUGGESTS sessions in genuinely free time.
   regular: reserves sessions on chosen days (or plans to a deadline). Tasks without a stored mode:
   an estimate + deadline means 'regular', everything else 'backlog'. */

export const DEF_SESS = 30;
export const FLEX_SESS = 15;
export const ANY_START = "09:00";
export const FLEX_FROM = "08:00";
export const HABIT_DAYS = 14;
export const DEF_UNTIL = "23:00";
export const SESS_CHOICES = [3, 5, 10, 15, 20, 30, 45, 60, 90];
const ANY_BY_TIER = ["09:00", "09:00", "13:00", "16:00"];

export function schedOf(t: TaskDTO): ScheduleMode {
  if (t.plan?.sched) return t.plan.sched;
  return t.estMin > 0 && t.dueDate ? "regular" : "backlog";
}

export type EffPlan = Required<Omit<TaskPlan, "stale">> & { estMin: number; doneMin: number };

export function effP(t: Pick<TaskDTO, "plan" | "estMin" | "doneMin">, tier = -1): EffPlan {
  const p = t.plan ?? ({ sched: "backlog" } as TaskPlan);
  const days = Array.isArray(p.days) && p.days.length ? p.days : [0, 1, 2, 3, 4, 5, 6];
  const start = p.start || (tier >= 0 && tier < 4 ? ANY_BY_TIER[tier] : ANY_START);
  const sessionMin = (p.sessionMin ?? 0) > 0 ? Number(p.sessionMin) : p.sched === "flex" ? FLEX_SESS : DEF_SESS;
  return {
    sched: p.sched ?? "backlog",
    from: p.from ?? "",
    days,
    start,
    sessionMin,
    perDay: Math.max(1, Number(p.perDay) || 1),
    until: p.until || DEF_UNTIL,
    skipOv: p.skipOv ?? true,
    estMin: t.estMin,
    doneMin: t.doneMin,
  };
}

export function effTarget(t: TaskDTO, td: string) {
  if (!t.dueDate) return addDays(td, HABIT_DAYS - 1);
  return t.dueDate < td ? td : t.dueDate;
}

/* ---------- Priority (Eisenhower Matrix) ----------
   Tier 0 Do (Important + Urgent), 1 Schedule (Important), 2 Delegate (Urgent), 3 Eliminate. */

export const PRIO_NAMES = ["Do first", "Schedule", "Delegate", "Eliminate"];
export const PRIO_LONG = ["Important + urgent", "Important, not urgent", "Urgent, not important", "Neither"];

export function prioTier(t: Pick<TaskDTO, "important" | "urgent">) {
  const imp = t.important === true;
  const urg = t.urgent === true;
  return imp ? (urg ? 0 : 1) : urg ? 2 : 3;
}

export type Quadrant = "do" | "sch" | "del" | "eli" | "ns";
export const quad = (t: Pick<TaskDTO, "important" | "urgent">): Quadrant =>
  t.important === null || t.urgent === null ? "ns" : t.important ? (t.urgent ? "do" : "sch") : t.urgent ? "del" : "eli";

/** "P1 · Do first" or "Unsorted". */
export const prioLabel = (t: TaskDTO) => (quad(t) === "ns" ? "Unsorted" : `P${prioTier(t) + 1}`);

/* ---------- Deadline severity ---------- */

export type Severity = "done" | "none" | "emg" | "urg" | "upc" | "safe";
export const SEV_NAMES: Record<Severity, string> = {
  emg: "Emergency",
  urg: "Urgent",
  upc: "Upcoming",
  safe: "Safe",
  done: "Done",
  none: "",
};

export function sev(t: TaskDTO, now = new Date()): Severity {
  if (t.status === "done") return "done";
  if (!t.dueDate) return "none";
  const d = daysLeft(t.dueDate, now);
  return d <= 0 ? "emg" : d <= 5 ? "urg" : d <= 9 ? "upc" : "safe";
}

export function dueText(t: TaskDTO, now = new Date()) {
  if (!t.dueDate) return "";
  const d = daysLeft(t.dueDate, now);
  return d < 0 ? `${-d} day${d === -1 ? "" : "s"} overdue` : d === 0 ? "due today" : d === 1 ? "due tomorrow" : `due in ${d} days`;
}

/* ---------- Occupancy index ---------- */

type Occ = Map<string, Array<[number, number, BlockDTO]>>;

function occIndex(list: BlockDTO[]): Occ {
  const m: Occ = new Map();
  for (const o of list) {
    const s = ms(o.startAt);
    const e = ms(o.endAt);
    let d = ymd(new Date(Math.min(s, e)));
    const last = ymd(new Date(Math.max(s, e)));
    for (let g = 0; g < 400; g++) {
      let a = m.get(d);
      if (!a) m.set(d, (a = []));
      a.push([s, e, o]);
      if (d >= last) break;
      d = addDays(d, 1);
    }
  }
  return m;
}

function busyAt(ix: Occ, ds: string, s: number, e: number, loc: number[]) {
  const a = ix.get(ds);
  if (a) for (const [bs, be] of a) if (bs < e && s < be) return true;
  for (let i = 0; i < loc.length; i += 2) if (loc[i] < e && s < loc[i + 1]) return true;
  return false;
}

/** Free time for a `dur`-minute session on day ds: first at `start`, then the next free time after it, inside the window. */
function slot(ds: string, dur: number, start: string, ix: Occ, loc: number[], now: Date, force: boolean, win: [string, string]) {
  const lo = +at(ds, win[0]);
  const hi = +at(ds, win[1]);
  const nowN = +now;
  const durMs = dur * 6e4;
  let blocked0 = false;
  for (let sh = 0; sh <= 720; sh += 15) {
    const s = at(ds, start, sh);
    const sN = +s;
    const eN = sN + durMs;
    if (sN <= nowN || sN < lo || eN > hi) continue;
    if (ymd(s) !== ds || ymd(new Date(eN)) !== ds) continue;
    if (force || !busyAt(ix, ds, sN, eN, loc)) return { s, moved: sh !== 0 && blocked0 };
    if (sh === 0) blocked0 = true;
  }
  return null;
}

export type PlanPick = { date: string; startAt: Date; endAt: Date; ov: boolean; cf: boolean };

function collect(p: EffPlan, from: string, to: string, dur: number, ix: Occ, now: Date) {
  const out: PlanPick[] = [];
  const win: [string, string] = ["06:00", p.until || DEF_UNTIL];
  const pd = Math.max(1, p.perDay || 1);
  const confl: string[] = [];
  let skipped = 0;
  const f = p.from && p.from > from ? p.from : from;
  for (let d = f; d <= to; d = addDays(d, 1)) {
    if (!p.days.includes(dowOf(d))) continue;
    const loc: number[] = [];
    let got = 0;
    for (let k = 0; k < pd; k++) {
      let r = slot(d, dur, p.start, ix, loc, now, false, win);
      let ov = false;
      if (!r && k === 0) {
        const f2 = slot(d, dur, p.start, ix, loc, now, true, win);
        if (f2) {
          confl.push(d);
          if (!p.skipOv) {
            r = f2;
            ov = true;
          }
        }
      }
      if (!r) break;
      const e = new Date(+r.s + dur * 6e4);
      out.push({ date: d, startAt: r.s, endAt: e, ov, cf: !ov && r.moved });
      loc.push(+r.s, +e);
      got++;
    }
    if (!got) skipped++;
  }
  return { out, skipped, confl };
}

function planPrep(t: TaskDTO, blocks: BlockDTO[], now: Date) {
  const mine = blocks.filter((b) => b.taskId === t.id);
  const up = mine.filter((b) => b.status === "planned" && ms(b.endAt) > +now);
  const keep = up.filter((b) => b.origin !== "auto" || b.locked);
  const drop = up.filter((b) => b.origin === "auto" && !b.locked);
  const ds = new Set(drop);
  return {
    missed: mine.filter((b) => b.status === "missed").length,
    keep,
    drop,
    idx: occIndex(blocks.filter((b) => !ds.has(b) && b.status !== "missed")),
  };
}

export type PlanResult = {
  habit?: boolean;
  conflict: number;
  tier: number;
  moved: number;
  rem: number;
  need: number;
  elig: number;
  perDayNeed: number;
  pct: number;
  tgt: string;
  keep: BlockDTO[];
  drop: BlockDTO[];
  picks: PlanPick[];
  recMin: number;
  est: string | null;
  atRisk: boolean;
  short: number;
  missed: number;
  skipped: number;
  overlap: number;
  reasons: string[];
};

/** Rule-based deadline planner. Same inputs, same plan. */
export function planCalc(t: TaskDTO, blocks: BlockDTO[], now: Date): PlanResult | null {
  if (!(t.estMin > 0) || !t.dueDate) return null;
  const tier = prioTier(t);
  const p = effP(t, tier);
  const td = ymd(now);
  const done = t.doneMin;
  const rem = Math.max(0, t.estMin - done);
  const pct = Math.min(100, Math.round((100 * done) / t.estMin));
  const tgt = effTarget(t, td);
  const P = planPrep(t, blocks, now);
  const keepMin = P.keep.reduce((a, b) => a + dmin(b), 0);
  const need = Math.max(0, rem - keepMin);
  const dur = p.sessionMin;
  let picks: PlanPick[] = [];
  let skipped = 0;
  let short = 0;
  let late: string | null = null;
  let confl: string[] = [];
  const R: string[] = [];
  R.push(`Remaining work: ${fmt(rem)} of ${fmt(t.estMin)} (${pct}% done).`);
  R.push(
    `Sessions can be placed from ${fd(p.from && p.from > td ? p.from : td)} through ${fd(tgt)} (the deadline, which is never changed), finishing by ${fhm(p.until)}.`,
  );
  if (need > 0) {
    const c = collect(p, td, tgt, dur, P.idx, now);
    confl = c.confl;
    skipped = c.skipped;
    const sess = Math.ceil(need / dur);
    if (c.out.length >= sess) {
      const step = Math.floor(c.out.length / sess);
      picks = Array.from({ length: sess }, (_, i) => c.out[i * step]);
    } else {
      picks = c.out;
      short = Math.max(0, need - picks.length * dur);
      if (short > 0) {
        const ext = collect(p, addDays(tgt, 1), addDays(tgt, 180), dur, P.idx, now).out;
        let r = short;
        let i = 0;
        late = addDays(tgt, 180);
        while (r > 0 && i < ext.length) {
          late = ext[i].date;
          r -= dur;
          i++;
        }
        if (r > 0) late = addDays(tgt, 180);
      }
    }
    if (!short && picks.length) {
      const last = need - (picks.length - 1) * dur;
      if (last > 0 && last < dur) {
        const q = picks[picks.length - 1];
        picks[picks.length - 1] = { ...q, endAt: new Date(+q.startAt + Math.ceil(last / 15) * 15 * 6e4) };
      }
    }
  }
  const dates = picks
    .map((x) => x.date)
    .concat(P.keep.map((b) => ymd(new Date(b.endAt))))
    .sort();
  const est = rem === 0 ? null : late || dates[dates.length - 1] || null;
  const atRisk = rem > 0 && (short > 0 || (need > 0 && !picks.length) || t.dueDate < td);
  const f0 = p.from && p.from > td ? p.from : td;
  let elig = 0;
  for (let d = f0; d <= tgt; d = addDays(d, 1)) if (p.days.includes(dowOf(d))) elig++;
  const perDayNeed = elig ? Math.ceil(need / elig / 5) * 5 : 0;
  if (P.keep.length) R.push(`${P.keep.length} manual session(s) already cover ${fmt(keepMin)} and are kept exactly as they are.`);
  const ovn = picks.filter((x) => x.ov).length;
  if (ovn) R.push(`${ovn} session(s) overlap another block. They are still planned and shown in red, so nothing is hidden.`);
  if (skipped) R.push(`${skipped} workday(s) have no free time in your working hours and are left unscheduled.`);
  if (P.missed) R.push(`${P.missed} earlier session(s) were missed. They don't count as progress, so the work is spread over the days that are left.`);
  if (short > 0)
    R.push(
      `Even at full capacity ${fmt(short)} would remain by ${fd(tgt)}: your settings fit ${fmt(need - short)} of ${fmt(need)}, and about ${fmt(perDayNeed)} a day over ${elig} eligible day(s) is needed. At this pace you would finish around ${late ? fd(late) : "much later"}.${late && late > t.dueDate ? " That is after your deadline." : ""} Your deadline and preferences are not changed.`,
    );
  if (t.dueDate < td && rem > 0) R.push("The deadline has passed. Nothing is moved automatically.");
  if (!atRisk && picks.length && est)
    R.push(`${picks.length} session(s) spread over your workdays finish ${fd(est)}, ${dayNum(t.dueDate) - dayNum(est) === 0 ? "on the deadline day" : `${dayNum(t.dueDate) - dayNum(est)} day(s) before the deadline`}.`);
  return {
    conflict: confl.length,
    tier,
    moved: picks.filter((x) => x.cf).length,
    rem,
    need,
    elig,
    perDayNeed,
    pct,
    tgt,
    keep: P.keep,
    drop: P.drop,
    picks,
    recMin: dur,
    est,
    atRisk,
    short,
    missed: P.missed,
    skipped,
    overlap: ovn,
    reasons: R,
  };
}

/* ---------- Filler guard ----------
   Low-priority sessions (habits, "when time allows") must never make a higher-priority deadline worse. */

const FR = { done: 0, on: 1, risk: 2, no: 3 } as const;

function critOf(w: World, t: TaskDTO, now: Date) {
  const td = ymd(now);
  const k = prioTier(t);
  return openTasks(w)
    .filter((x) => x.id !== t.id && x.dueDate && x.dueDate >= td && x.estMin > x.doneMin && (prioTier(x) < k || prioTier(x) <= 1))
    .sort((a, b) => (a.dueDate! < b.dueDate! ? -1 : 1))
    .slice(0, 8);
}

function fillerGuard(w: World, t: TaskDTO, picks: PlanPick[], now: Date) {
  if (!picks.length) return picks;
  const L = critOf(w, t, now);
  if (!L.length) return picks;
  const score = (blocks: BlockDTO[]) =>
    L.map((x) => {
      const f = feas({ tasks: w.tasks, blocks }, x, now);
      return f ? [FR[f.st], f.short] : [0, 0];
    });
  const base = score(w.blocks);
  const ok = (list: PlanPick[]) => {
    const tmp: BlockDTO[] = list.map((x, i) => ({
      id: `__f${i}`,
      taskId: t.id,
      type: "task",
      title: "",
      startAt: x.startAt.toISOString(),
      endAt: x.endAt.toISOString(),
      origin: "manual",
      locked: false,
      status: "planned",
      workedMin: null,
      adhoc: false,
      movedFrom: null,
    }));
    const s = score(w.blocks.concat(tmp));
    return !s.some((v, i) => v[0] > base[i][0] || v[1] > base[i][1]);
  };
  if (ok(picks)) return picks;
  const keep: PlanPick[] = [];
  for (const x of picks) if (ok(keep.concat(x))) keep.push(x);
  return keep;
}

/** Regular sessions without deadline + estimate (habits): reserve sessions on the chosen days over the next two weeks. */
export function planHabit(w: World, t: TaskDTO, now: Date): PlanResult {
  const td = ymd(now);
  const tier = prioTier(t);
  const p = effP(t, tier);
  const chosen = t.plan?.days?.length ? t.plan.days : null;
  const days = chosen ?? [0, 1, 2, 3, 4, 5, 6];
  const tgt = t.dueDate && t.dueDate >= td ? t.dueDate : addDays(td, HABIT_DAYS - 1);
  const P = planPrep(t, w.blocks, now);
  const pd = p.perDay;
  const dur = p.sessionMin;
  const est = t.estMin;
  const rem = est > 0 ? Math.max(0, est - t.doneMin) : 0;
  const keepMin = P.keep.reduce((a, b) => a + dmin(b), 0);
  const need = est > 0 ? Math.max(0, rem - keepMin) : Infinity;
  const held = (d: string) =>
    w.blocks.filter((b) => b.taskId === t.id && (b.status === "done" || P.keep.includes(b)) && ymd(new Date(b.startAt)) === d).length;
  let out: PlanPick[] = [];
  let skipped = 0;
  if (need > 0) {
    const c = collect({ ...p, days }, td, tgt, dur, P.idx, now);
    skipped = c.skipped;
    const seen: Record<string, number> = {};
    let tot = 0;
    for (const x of c.out) {
      seen[x.date] = (seen[x.date] || 0) + 1;
      if (seen[x.date] > pd - held(x.date)) continue;
      if (tot >= need) break;
      out.push(x);
      tot += dur;
    }
    out = fillerGuard(w, t, out, now);
  }
  const sorted = days.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  const R = [
    chosen
      ? `Reserves ${fmt(dur)} on ${sorted.map((d) => DAY_NAMES[d]).join(", ")}${pd > 1 ? ` (up to ${pd} a day)` : ""} for the next ${HABIT_DAYS} days.`
      : `No workdays chosen, so any day is allowed: ${fmt(dur)}${pd > 1 ? ` (up to ${pd} a day)` : ""} for the next ${HABIT_DAYS} days.`,
    "Sessions only use free time. They never overlap fixed commitments, and higher-priority work keeps priority.",
  ];
  if (skipped) R.push(`${skipped} day(s) have no free time in your working hours and stay empty.`);
  return {
    habit: true,
    conflict: 0,
    tier,
    moved: 0,
    rem,
    need: est > 0 ? (need as number) : 0,
    elig: 0,
    perDayNeed: 0,
    pct: est ? Math.min(100, Math.round((100 * t.doneMin) / est)) : 0,
    tgt,
    keep: P.keep,
    drop: P.drop,
    picks: out,
    recMin: dur,
    est: out.length ? out[out.length - 1].date : null,
    atRisk: false,
    short: 0,
    missed: P.missed,
    skipped,
    overlap: 0,
    reasons: R,
  };
}

export function planFor(w: World, t: TaskDTO, now = new Date()) {
  return schedOf(t) === "regular" && !(t.estMin > 0 && t.dueDate) ? planHabit(w, t, now) : planCalc(t, w.blocks, now);
}

/* ---------- Deadline feasibility ---------- */

export type FeasState = "on" | "risk" | "no" | "done";
export const FEAS_LABEL: Record<FeasState, string> = {
  on: "On track",
  risk: "At risk",
  no: "Not feasible",
  done: "Complete",
};
export type Feas = { t: TaskDTO; est: number; done: number; rem: number; sch: number; uns: number; short: number; st: FeasState };

export function feas(w: World, t: TaskDTO, now = new Date()): Feas | null {
  if (!(t.estMin > 0) || !t.dueDate) return null;
  const est = t.estMin;
  const done = t.doneMin;
  const rem = Math.max(0, est - done);
  const dueEnd = +new Date(`${t.dueDate}T23:59:59`);
  const nt = +now;
  let sch = 0;
  for (const b of w.blocks)
    if (b.taskId === t.id && b.status === "planned" && ms(b.endAt) > nt && ms(b.startAt) <= dueEnd) sch += dmin(b);
  const uns = Math.max(0, rem - sch);
  let st: FeasState = "on";
  let short = 0;
  if (rem === 0) st = "done";
  else if (uns > 0) {
    const c = planCalc(t, w.blocks, now);
    short = c ? c.short : uns;
    st = short > 0 || dueEnd < nt ? "no" : "risk";
  } else {
    const last = w.blocks
      .filter((b) => b.taskId === t.id && b.status === "planned" && ms(b.endAt) > nt)
      .map((b) => ymd(new Date(b.startAt)))
      .sort()
      .pop();
    if (last && last === t.dueDate && daysLeft(t.dueDate, now) <= 2) st = "risk";
  }
  return { t, est, done, rem, sch, uns, short, st };
}

export function feasAll(w: World, now = new Date()) {
  return openTasks(w)
    .filter((t) => t.estMin > 0 && t.dueDate)
    .sort((a, b) => (a.dueDate! < b.dueDate! ? -1 : 1))
    .map((t) => feas(w, t, now)!)
    .filter(Boolean);
}

/* ---------- "When time allows" suggestions (Today) ---------- */

export type FlexSuggestion = { t: TaskDTO; startAt: Date; endAt: Date; min: number };

export function flexSuggest(w: World, now = new Date(), max = 2, sessionRunning = false): FlexSuggestion[] {
  if (sessionRunning) return [];
  const td = ymd(now);
  const dow = now.getDay();
  const n5 = Math.ceil(+now / 3e5) * 3e5;
  const C = openTasks(w)
    .filter(
      (t) =>
        schedOf(t) === "flex" &&
        (!(t.estMin > 0) || t.doneMin < t.estMin) &&
        (!t.plan?.days?.length || t.plan.days.includes(dow)),
    )
    .sort(
      (a, b) =>
        prioTier(a) - prioTier(b) ||
        (a.dueDate || "9").localeCompare(b.dueDate || "9") ||
        a.createdAt.localeCompare(b.createdAt),
    );
  if (!C.length) return [];
  const day0 = +at(td, "00:00");
  const day1 = day0 + 864e5;
  const busy: Array<[number, number]> = [];
  for (const b of w.blocks) {
    const s = ms(b.startAt);
    const e = ms(b.endAt);
    if (b.status !== "missed" && e > n5 && s < day1 && e > day0) busy.push([s, e]);
  }
  busy.sort((a, b) => a[0] - b[0]);
  const out: FlexSuggestion[] = [];
  for (const t of C) {
    if (out.length >= max) break;
    if (
      w.blocks.some(
        (b) =>
          b.taskId === t.id &&
          b.status !== "missed" &&
          (b.status === "done" || ms(b.endAt) > +now) &&
          ymd(new Date(b.startAt)) === td,
      )
    )
      continue;
    const pp = effP(t);
    const dur = pp.sessionMin * 6e4;
    const latest = +at(td, pp.until);
    const gaps: Array<[number, number]> = [];
    let cur = Math.max(n5, +at(td, FLEX_FROM));
    for (const [s0, e0] of busy) {
      if (e0 <= cur) continue;
      if (s0 > cur) gaps.push([cur, s0]);
      cur = Math.max(cur, Math.ceil(e0 / 3e5) * 3e5);
    }
    gaps.push([cur, latest]);
    let tries = 0;
    let pick: PlanPick | null = null;
    scan: for (const [gs, ge0] of gaps) {
      const ge = Math.min(ge0, latest);
      for (let st = gs; st + dur <= ge; st += Math.max(dur, 18e5)) {
        if (++tries > 12) break scan;
        const cand: PlanPick = { date: td, startAt: new Date(st), endAt: new Date(st + dur), ov: false, cf: false };
        if (fillerGuard(w, t, [cand], now).length) {
          pick = cand;
          break scan;
        }
      }
    }
    if (!pick) continue;
    out.push({ t, startAt: pick.startAt, endAt: pick.endAt, min: pp.sessionMin });
    busy.push([+pick.startAt, +pick.endAt]);
    busy.sort((a, b) => a[0] - b[0]);
  }
  return out;
}

/* ---------- Recommendation (One Thing picker, buckets) ---------- */

/** Open tasks by priority tier, then deadline, then title. */
export function bucketList(w: World, exId: string | null = null) {
  return openTasks(w)
    .filter((t) => t.id !== exId)
    .sort(
      (a, b) =>
        prioTier(a) - prioTier(b) ||
        (a.dueDate || "9").localeCompare(b.dueDate || "9") ||
        a.title.localeCompare(b.title),
    );
}

export type BlockState = "done" | "cur" | "miss" | "up";
export type BlockInfo = { b: BlockDTO; t: TaskDTO; k: BlockState; avail?: number | null };

export function todayTaskBlocks(w: World, now = new Date(), runningBlockId?: string | null): BlockInfo[] {
  const td = ymd(now);
  const n = +now;
  return w.blocks
    .filter((b) => b.taskId && b.type === "task" && ymd(new Date(b.startAt)) === td && taskById(w, b.taskId))
    .sort((a, b) => a.startAt.localeCompare(b.startAt))
    .map((b) => {
      const st = ms(b.startAt);
      const en = ms(b.endAt);
      const run = runningBlockId === b.id;
      const k: BlockState =
        b.status === "done" ? "done" : run || (st <= n && n < en && b.status !== "missed") ? "cur" : b.status === "missed" || en <= n ? "miss" : "up";
      return { b, t: taskById(w, b.taskId)!, k };
    });
}

/** Priority tier dominates (60 per step); deadline risk adds at most 40, so a closer deadline alone never beats a higher priority. */
export function pkScore(w: World, t: TaskDTO, info: BlockInfo | null, now = new Date()) {
  let sc = (3 - prioTier(t)) * 60;
  sc += ({ emg: 30, urg: 20, upc: 10, safe: 2 } as Record<string, number>)[sev(t, now)] || 0;
  const f = t.dueDate && t.estMin > 0 ? feas(w, t, now) : null;
  if (f?.st === "no") sc += 10;
  else if (f?.st === "risk") sc += 6;
  if (info?.k === "cur") sc += 50;
  else if (info?.k === "up") sc += (ms(info.b.startAt) - +now) / 6e4 <= 60 ? 30 : 15;
  else if (info?.k === "miss") sc += 12;
  const r = remaining(t);
  if (r !== null && info?.avail && r <= info.avail) sc += 4;
  return sc;
}

export function pkWhy(t: TaskDTO, info: BlockInfo | null, now = new Date()) {
  const bits = [prioLabel(t)];
  if (t.dueDate) {
    const d = dueText(t, now);
    bits.push(d[0].toUpperCase() + d.slice(1));
  }
  const r = remaining(t);
  if (r !== null) bits.push(r > 0 ? `${fmt(r)} remaining` : "estimate reached");
  if (info?.k === "cur") bits.push("scheduled now");
  else if (info?.k === "up") bits.push(`scheduled ${new Date(info.b.startAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`);
  return bits.join(" · ");
}

const SEV_ORDER: Record<string, number> = { emg: 0, urg: 1, upc: 2, safe: 3 };

export function pkBuild(w: World, now = new Date(), runningBlockId?: string | null) {
  const n = +now;
  const blocks = todayTaskBlocks(w, now, runningBlockId);
  const inA = new Set(blocks.filter((x) => x.k !== "done").map((x) => x.t.id));
  const nextStart = blocks.filter((x) => x.k === "up").map((x) => ms(x.b.startAt))[0];
  const avail = nextStart ? Math.max(0, Math.round((nextStart - n) / 6e4)) : null;
  const cand = new Map<string, BlockInfo>();
  for (const x of blocks)
    if (x.k !== "done" && x.t.status !== "done") {
      const pv = cand.get(x.t.id);
      if (!pv || x.k === "cur" || (x.k === "up" && pv.k !== "cur")) cand.set(x.t.id, { ...x, avail: x.k === "cur" ? null : avail });
    }
  const O = openTasks(w);
  const dls = O.filter((t) => t.dueDate).sort(
    (a, b) =>
      SEV_ORDER[sev(a, now)] - SEV_ORDER[sev(b, now)] || prioTier(a) - prioTier(b) || a.dueDate!.localeCompare(b.dueDate!),
  );
  let best: { t: TaskDTO; info: BlockInfo | null } | null = null;
  let bs = -1;
  const consider = (t: TaskDTO, info: BlockInfo | null) => {
    const r = remaining(t);
    if (r !== null && r <= 0 && info?.k !== "cur") return;
    const sc = pkScore(w, t, info && { ...info, avail }, now);
    if (sc > bs) {
      bs = sc;
      best = { t, info };
    }
  };
  cand.forEach((v) => consider(v.t, v));
  for (const t of dls.slice(0, 60)) if (!cand.has(t.id)) consider(t, null);
  for (const t of bucketList(w).slice(0, 40)) if (!cand.has(t.id) && !t.dueDate) consider(t, null);
  const b = best as { t: TaskDTO; info: BlockInfo | null } | null;
  return { blocks, inA, dls, bk: b ? b.t.id : null, best: b, avail, total: O.length };
}

/** Length to suggest for the next session: the next planned block, else the task's session length, else 25. */
export function sugMin(w: World, t: TaskDTO, now = new Date()) {
  const nb = w.blocks
    .filter((b) => b.taskId === t.id && b.status === "planned" && ms(b.endAt) > +now)
    .sort((a, b) => a.startAt.localeCompare(b.startAt))[0];
  return Math.min(180, Math.max(3, nb ? dmin(nb) : t.plan?.sessionMin || 25));
}

/** Tasks scheduled or due today, plus the day's One Thing (Focus → One Thing bucket). */
export function todayBucket(w: World, oneThingId: string | null, exId: string | null, now = new Date()) {
  const td = ymd(now);
  const seen = new Set<string>();
  const out: Array<{ t: TaskDTO; k: "sch" | "due" | "over" | "one"; b?: BlockDTO }> = [];
  const bl = w.blocks
    .filter(
      (b) =>
        b.taskId && b.type === "task" && b.status === "planned" && ymd(new Date(b.startAt)) === td && ms(b.endAt) > +now - 36e5,
    )
    .sort((x, y) => x.startAt.localeCompare(y.startAt));
  for (const b of bl) {
    const t = taskById(w, b.taskId);
    if (!t || t.status !== "open" || t.id === exId || seen.has(t.id)) continue;
    seen.add(t.id);
    out.push({ t, k: "sch", b });
  }
  for (const t of bucketList(w, exId).filter((t) => !seen.has(t.id) && t.dueDate && t.dueDate <= td)) {
    seen.add(t.id);
    out.push({ t, k: t.dueDate! < td ? "over" : "due" });
  }
  const o = taskById(w, oneThingId);
  if (o && o.status === "open" && o.id !== exId && !seen.has(o.id)) out.unshift({ t: o, k: "one" });
  return out;
}

/* ---------- Daily plan (Focus → Day) ---------- */

/** Does task t still need a session on day ds? Minutes to suggest, or null. */
export function needOf(w: World, t: TaskDTO, ds: string, now = new Date()) {
  const s = schedOf(t);
  if (!hasPlan(t) || s === "backlog") return null;
  const td = ymd(now);
  if (ds < td || (t.dueDate && ds > t.dueDate)) return null;
  const days = t.plan?.days ?? [];
  if (days.length && !days.includes(dowOf(ds))) return null;
  const ef = effP(t, prioTier(t));
  const rem = remaining(t);
  const mine = w.blocks.filter((b) => b.taskId === t.id && b.type === "task" && b.status === "planned" && ms(b.endAt) > +now);
  const onDay =
    mine.filter((b) => ymd(new Date(b.startAt)) === ds).length +
    w.blocks.filter((b) => b.taskId === t.id && b.status === "done" && ymd(new Date(b.startAt)) === ds).length;
  if (onDay >= (s === "regular" ? ef.perDay : 1)) return null;
  if (rem !== null) {
    const planned = mine.reduce((a, b) => a + dmin(b), 0);
    const need = rem - planned;
    if (need <= 0) return null;
    return { min: Math.max(3, Math.min(ef.sessionMin, Math.ceil(need))), need, rem, planned };
  }
  return { min: ef.sessionMin, need: null, rem: null, planned: 0 };
}

export type BucketItem = { t: TaskDTO; min: number; need: number | null; sc: number; kind: ScheduleMode };

export function dayBucket(w: World, ds: string, rank: string[] = [], now = new Date()) {
  const req: BucketItem[] = [];
  const flex: BucketItem[] = [];
  for (const t of openTasks(w)) {
    const s = schedOf(t);
    if (s === "backlog") continue;
    const n = needOf(w, t, ds, now);
    if (!n) continue;
    (s === "flex" ? flex : req).push({ t, min: n.min, need: n.need, sc: pkScore(w, t, null, now), kind: s });
  }
  const by = (a: BucketItem, b: BucketItem) => b.sc - a.sc || (a.t.dueDate || "9").localeCompare(b.t.dueDate || "9");
  req.sort(by);
  flex.sort(by);
  if (rank.length) {
    const pos = (id: string) => {
      const i = rank.indexOf(id);
      return i < 0 ? 1e9 : i;
    };
    req.sort((a, b) => pos(a.t.id) - pos(b.t.id) || by(a, b));
  }
  return { req, flex };
}

/** Minutes between 6:00 AM and 11:00 PM: available (minus fixed commitments), planned, free, actually worked. */
export function dayStats(w: World, ds: string, now = new Date()) {
  const td = ymd(now);
  const a = Math.max(+at(ds, "06:00"), ds === td ? +now : 0);
  const z = +at(ds, "23:00");
  if (z <= a) return { avail: 0, planned: 0, free: 0, actual: 0, fixed: 0 };
  const L = w.blocks.filter((b) => b.status !== "missed" && ms(b.startAt) < z && ms(b.endAt) > a);
  const union = (list: BlockDTO[]) => {
    const iv = list
      .map((b) => [Math.max(a, ms(b.startAt)), Math.min(z, ms(b.endAt))] as [number, number])
      .filter((x) => x[1] > x[0])
      .sort((p, q) => p[0] - q[0]);
    let m = 0;
    let cs: number | null = null;
    let ce = 0;
    for (const [s, e] of iv) {
      if (cs === null) {
        cs = s;
        ce = e;
      } else if (s <= ce) ce = Math.max(ce, e);
      else {
        m += ce - cs;
        cs = s;
        ce = e;
      }
    }
    if (cs !== null) m += ce - cs;
    return m / 6e4;
  };
  const fixed = union(L.filter((b) => b.type === "shift"));
  const total = (z - a) / 6e4;
  const task = w.blocks.filter((b) => b.taskId && b.type === "task" && b.status !== "missed" && ymd(new Date(b.startAt)) === ds);
  return {
    avail: Math.max(0, Math.round(total - fixed)),
    planned: task.reduce((s, b) => s + dmin(b), 0),
    free: Math.max(0, Math.round(total - union(L))),
    actual: task.reduce((s, b) => s + (b.status === "done" ? b.workedMin || 0 : 0), 0),
    fixed: Math.round(fixed),
  };
}

/** First free start on day ds (15-minute grid, 6:00 AM–11:00 PM, after now) for `dur` minutes. */
export function nearestFree(w: World, ds: string, dur: number, from: Date | null, now = new Date(), ignoreId?: string) {
  const lo = Math.max(+at(ds, "06:00"), ds === ymd(now) ? Math.ceil(+now / 9e5) * 9e5 : 0);
  const hi = +at(ds, DEF_UNTIL);
  const others = w.blocks.filter((b) => b.id !== ignoreId && b.status !== "missed");
  const free = (s: number) => {
    const e = s + dur * 6e4;
    return e <= hi && !others.some((b) => ms(b.startAt) < e && s < ms(b.endAt));
  };
  const start = from ? Math.max(lo, Math.round(+from / 9e5) * 9e5) : lo;
  for (let k = 0; k < 140; k++) {
    for (const sg of k ? [1, -1] : [1]) {
      const s = start + sg * k * 9e5;
      if (s < lo || s + dur * 6e4 > hi) continue;
      if (free(s)) return new Date(s);
    }
  }
  return null;
}

/** Blocks on day ds that overlap another block. */
export function overlaps(list: BlockDTO[]) {
  const ids = new Set<string>();
  const L = list.filter((b) => b.status !== "missed").sort((a, b) => a.startAt.localeCompare(b.startAt));
  for (let i = 0; i < L.length; i++)
    for (let j = i + 1; j < L.length && ms(L[j].startAt) < ms(L[i].endAt); j++) {
      ids.add(L[i].id);
      ids.add(L[j].id);
    }
  return ids;
}

export const blocksOn = (w: World, ds: string) =>
  w.blocks.filter((b) => ymd(new Date(b.startAt)) === ds).sort((a, b) => a.startAt.localeCompare(b.startAt));

/* ---------- Streak ---------- */

export function streak(focusDays: string[], now = new Date()) {
  const ds = new Set(focusDays);
  let d = ymd(now);
  if (!ds.has(d)) d = addDays(d, -1);
  let n = 0;
  while (ds.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

/* ---------- Mountain climb: sessions are checkpoints, position = real focus minutes ---------- */

export function climb(t: TaskDTO | null, sessionMin: number) {
  const est = t && t.estMin > 0 ? t.estMin : 0;
  const sm = Math.max(1, sessionMin);
  const done = t?.doneMin ?? 0;
  const N = est ? Math.max(1, Math.ceil(est / sm - 1e-9)) : 1;
  const idx = est ? Math.min(N, Math.floor(done / sm + 1e-9) + 1) : 1;
  let cps: number[] = [];
  if (est) for (let i = 1; i < N; i++) cps.push(Math.min(0.98, (i * sm) / est));
  const stp = Math.ceil(cps.length / 8);
  if (stp > 1) cps = cps.filter((_, i) => (i + 1) % stp === 0);
  cps.push(1);
  return { est, sm, done, N, idx, cps };
}
