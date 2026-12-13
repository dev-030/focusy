"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { addDays, at, blocksOn, dayBucket, dayStats, dmin, fmt, nearestFree, overlaps, type BucketItem } from "@/core/engine";
import { useApp } from "../app-context";
import { TimeGrid } from "../time-grid";
import { useSortable, sortRow } from "../sortable";
import { DateNav } from "../date-nav";
import { GlassGlow, Icon, MiniPlay, PrioTag, dayMed, timeOf } from "../ui";

export function DayView() {
  const app = useApp();
  const sp = useSearchParams();
  const router = useRouter();
  const day = sp.get("d") && /^\d{4}-\d{2}-\d{2}$/.test(sp.get("d")!) ? sp.get("d")! : app.today;
  const go = (d: string) => router.replace(`/dashboard/focus?v=day&d=${d}`, { scroll: false });
  const st = dayStats(app.world, day);
  const list = blocksOn(app.world, day);
  const ov = overlaps(list).size;
  const rank = app.state.dplan[day] ?? [];
  const B = dayBucket(app.world, day, rank);

  function placeItem(x: BucketItem) {
    const dur = Math.max(5, Math.ceil(x.min / 5) * 5);
    // Today: from now. Other days: from 9:00 AM, not the 6:00 AM edge of the window.
    const from = day === app.today ? new Date() : at(day, "09:00");
    const pref = x.t.plan?.start ? new Date(`${day}T${x.t.plan.start}`) : from;
    const s = nearestFree(app.world, day, dur, pref);
    if (!s) return app.toast("No free time left on this day for that session.", { tone: "error" });
    void app.changeBlocks(
      { create: [{ taskId: x.t.id, type: "task", startAt: s.toISOString(), endAt: new Date(+s + dur * 6e4).toISOString(), origin: "manual" }] },
      `Placed at ${timeOf(s)}`,
    );
  }

  const ids = B.req.map((x) => x.t.id);
  const { bindList, item: sortItem, ghost, lifted, keyMove } = useSortable({
    ids,
    enabled: B.req.length > 1,
    onMove(id, to) {
      const next = ids.filter((x) => x !== id);
      next.splice(to, 0, id);
      app.setDayPlan(day, next);
    },
  });
  const planned = list.filter((b) => b.type !== "shift").reduce((a, b) => a + dmin(b), 0);

  return (
    <div className="relative isolate space-y-5">
      <GlassGlow className="inset-x-0 top-0 h-[36rem]" />
      <div className="flex flex-wrap items-center gap-2">
        <DateNav
          unit="day"
          label={day === app.today ? "Today" : dayMed(day)}
          sub={day === app.today ? dayMed(day) : undefined}
          onPrev={() => go(addDays(day, -1))}
          onNext={() => go(addDays(day, 1))}
          value={day}
          today={app.today}
          weekStart={app.settings.weekStart}
          onPick={go}
        />
        <button type="button" className="btn btn-primary btn-glass ml-auto" onClick={() => app.open({ kind: "block", day })}>
          <Icon name="plus" size={18} /> Add block
        </button>
      </div>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(
          [
            ["Available", st.avail, "6 AM to 11 PM, minus commitments", "clock", "var(--accent)", 1],
            ["Planned", st.planned, "In task sessions", "cal", "var(--p2)", st.avail ? st.planned / st.avail : 0],
            ["Free", st.free, "Not booked yet", "sun", "var(--p3)", st.avail ? st.free / st.avail : 0],
            ["Focused", st.actual, st.planned ? `${Math.round((st.actual / st.planned) * 100)}% of planned` : "Logged on this day", "target", "var(--ok)", st.planned ? st.actual / st.planned : 0],
          ] as const
        ).map(([k, v, h, ic, c, f]) => (
          <div
            key={k}
            className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.025))] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
          >
            <dt className="flex items-center gap-2 text-sm text-muted">
              <span className="grid size-7 place-items-center rounded-lg" style={{ background: `color-mix(in srgb, ${c} 18%, transparent)`, color: c }}>
                <Icon name={ic} size={15} />
              </span>
              {k}
            </dt>
            <dd className="mt-3 text-2xl font-semibold tabular-nums tracking-tight">{fmt(v)}</dd>
            <dd className="mt-0.5 truncate text-xs text-muted">{h}</dd>
            <dd className="mt-3 h-1 overflow-hidden rounded-full bg-white/[0.07]" aria-hidden="true">
              <span className="block h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.min(100, Math.round(f * 100))}%`, background: c }} />
            </dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-5 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-2">
          <p className="hint">
            {list.length} block{list.length === 1 ? "" : "s"}, {fmt(planned)} planned.
            {ov > 0 && <span className="font-medium text-[var(--bad)]"> {ov} overlap.</span>} Click empty time to add a block, or drag a block to move it.
          </p>
          <TimeGrid days={[day]} ppm={1.3} />
        </div>

        <aside>
          <section className="glass p-5" aria-labelledby="pb-h">
            <h2 id="pb-h" className="flex items-baseline gap-2 text-base font-semibold">
              Priority bucket {B.req.length > 0 && <span className="text-sm font-normal tabular-nums text-muted">{B.req.length}</span>}
            </h2>
            <p className="mb-4 mt-1 text-sm text-muted">
              What needs a session {day === app.today ? "today" : "this day"}. Drag to set the order, then place a session or start now.
            </p>
            {B.req.length ? (
              <ol ref={bindList} className="-mx-1 space-y-1.5 px-1 py-1">
                {B.req.map((x, i) => (
                  <li key={x.t.id} {...sortItem(i)} className={`group relative cursor-grab select-none rounded-xl ${sortRow(lifted === i)} ${lifted < 0 ? "transition-colors" : ""}`}>
                    <BucketRow x={x} onPlace={() => placeItem(x)} grip={B.req.length > 1 ? (to) => keyMove(x.t.id, i + to) : undefined} />
                  </li>
                ))}
              </ol>
            ) : (
              <p className="hint">Nothing else needs a session on this day.</p>
            )}
            {ghost((i) => <BucketRow x={B.req[i]} onPlace={() => {}} grip={() => {}} ghost />)}
            {B.flex.length > 0 && (
              <>
                <h3 className="mb-2 mt-5 text-sm font-medium text-muted">When time allows</h3>
                <ul className="-mx-1 space-y-1.5 px-1">
                  {B.flex.map((x) => (
                    <li key={x.t.id} className="group rounded-xl bg-white/[0.04] transition-colors hover:bg-white/[0.08]">
                      <BucketRow x={x} onPlace={() => placeItem(x)} />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

function BucketRow({ x, onPlace, grip, ghost = false }: { x: BucketItem; onPlace: () => void; grip?: (dir: -1 | 1) => void; ghost?: boolean }) {
  const app = useApp();
  return (
    <div className="flex items-center gap-2 py-2.5 pl-1.5 pr-2.5">
      {grip ? (
        <button
          type="button"
          data-grip={ghost ? undefined : x.t.id}
          tabIndex={ghost ? -1 : undefined}
          aria-label={`Reorder ${x.t.title}. Use the up and down arrow keys.`}
          onKeyDown={(e) => {
            if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
            e.preventDefault();
            grip(e.key === "ArrowUp" ? -1 : 1);
          }}
          className={`grid h-8 w-5 shrink-0 cursor-grab touch-none place-items-center rounded transition-colors group-hover:text-muted focus-visible:text-text ${ghost ? "text-muted" : "text-muted/50"}`}
        >
          <Icon name="grip" size={14} />
        </button>
      ) : (
        <span className="w-1" aria-hidden="true" />
      )}
      <button type="button" tabIndex={ghost ? -1 : undefined} className="min-w-0 flex-1 cursor-[inherit] text-left" onClick={() => app.open({ kind: "detail", id: x.t.id })}>
        <span className="block truncate text-sm font-medium">{x.t.title}</span>
        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          <PrioTag t={x.t} />
          <span className="tabular-nums">{x.min} min</span>
          {x.need !== null && x.need > x.min && <span className="opacity-80">{fmt(x.need)} left to plan</span>}
        </span>
      </button>
      <button
        type="button"
        data-nodrag
        tabIndex={ghost ? -1 : undefined}
        onClick={onPlace}
        aria-label={`Place a ${x.min} minute session for ${x.t.title}`}
        className="grid h-9 shrink-0 place-items-center rounded-full px-3 text-xs font-medium text-muted transition-colors hover:bg-white/[0.08] hover:text-text"
      >
        Place
      </button>
      <MiniPlay label={`Focus now: ${x.t.title}`} onClick={() => app.startFocus({ taskId: x.t.id, min: x.min })} ghost={ghost} />
    </div>
  );
}
