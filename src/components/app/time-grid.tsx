"use client";

import { useEffect, useRef, useState } from "react";
import type { BlockDTO } from "@/core/model";
import { at, dmin, ms, nowMs, overlaps, prioTier, taskById, ymd } from "@/core/engine";
import { useApp, useNow } from "./app-context";
import { Icon, P_COLORS, timeOf } from "./ui";

const START_H = 6;
const END_H = 23;
const SNAP = 15;

type Drag = { id: string; dy: number; dCol: number; startY: number; startX: number; moved: boolean; colW: number };

const GLIDE = "top 220ms cubic-bezier(0.2,0,0,1), height 220ms cubic-bezier(0.2,0,0,1), left 220ms cubic-bezier(0.2,0,0,1), width 220ms cubic-bezier(0.2,0,0,1), transform 220ms cubic-bezier(0.2,0,0,1), box-shadow 220ms";
/** Room above 6 AM and below 11 PM so the edge hour labels aren't clipped. */
const PAD = 12;

/** Side-by-side lanes for blocks whose drawn boxes overlap, so none hides another. */
function lanes(items: Array<{ id: string; top: number; h: number }>) {
  const out = new Map<string, { lane: number; of: number }>();
  let group: string[] = [];
  let ends: number[] = [];
  let groupEnd = -Infinity;
  const flush = () => {
    for (const id of group) out.get(id)!.of = ends.length;
    group = [];
    ends = [];
  };
  for (const b of [...items].sort((a, c) => a.top - c.top)) {
    const e = b.top + b.h;
    if (b.top >= groupEnd) flush();
    let lane = ends.findIndex((x) => x <= b.top);
    if (lane < 0) lane = ends.push(e) - 1;
    else ends[lane] = e;
    out.set(b.id, { lane, of: 0 });
    group.push(b.id);
    groupEnd = Math.max(groupEnd, e);
  }
  flush();
  return out;
}

/**
 * Calendar grid from 6:00 AM to 11:00 PM. Blocks can be dragged to another
 * time (and day, in week view) on a 15-minute grid; tapping empty time adds a block.
 */
export function TimeGrid({ days, ppm = 1.1, compactHeader = false }: { days: string[]; ppm?: number; compactHeader?: boolean }) {
  const app = useApp();
  const now = useNow(60_000);
  const colsRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const height = (END_H - START_H) * 60 * ppm;

  // Scroll to the current time (or 8 AM) once.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const d = new Date();
    const mins = days.includes(ymd(d)) ? Math.max(0, (d.getHours() - START_H) * 60 + d.getMinutes() - 60) : 120;
    el.scrollTop = mins * ppm;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const all = days.map((d) => app.state.blocks.filter((b) => ymd(new Date(b.startAt)) === d));
  // Blocks entirely outside 6 AM to 11 PM would pile up at the grid's edge; they get their own row instead.
  const inHours = (b: BlockDTO, d: string) => {
    const base = +at(d, "00:00");
    return (ms(b.endAt) - base) / 6e4 > START_H * 60 && (ms(b.startAt) - base) / 6e4 < END_H * 60;
  };
  const byDay = all.map((l, i) => l.filter((b) => inHours(b, days[i])));
  const offHours = all.map((l, i) => l.filter((b) => !inHours(b, days[i])));
  const anyOff = offHours.some((l) => l.length);

  // Column width decides whether overlapping blocks sit side by side or stack.
  const [colW, setColW] = useState(0);
  useEffect(() => {
    const el = colsRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setColW(el.clientWidth / days.length));
    ro.observe(el);
    return () => ro.disconnect();
  }, [days.length]);

  function place(b: BlockDTO, col: number) {
    const s = new Date(b.startAt);
    const top = ((s.getHours() - START_H) * 60 + s.getMinutes()) * ppm;
    return { top: Math.max(0, top), h: Math.max(22, dmin(b) * ppm - 2), col };
  }

  function commit(b: BlockDTO, d: Drag) {
    const colW = (colsRef.current?.clientWidth ?? 1) / days.length;
    const dCol = days.length > 1 ? Math.round(d.dCol / colW) : 0;
    const dMin = Math.round(d.dy / ppm / SNAP) * SNAP;
    if (!dMin && !dCol) return;
    const fromCol = days.indexOf(ymd(new Date(b.startAt)));
    const toDay = days[Math.max(0, Math.min(days.length - 1, fromCol + dCol))];
    const s0 = new Date(b.startAt);
    const shifted = at(toDay, `${String(s0.getHours()).padStart(2, "0")}:${String(s0.getMinutes()).padStart(2, "0")}`, dMin);
    const lo = +at(toDay, "00:00");
    const startN = Math.max(lo, +shifted);
    const dur = ms(b.endAt) - ms(b.startAt);
    const newStart = new Date(startN);
    const newEnd = new Date(startN + dur);
    const old = { startAt: b.startAt, endAt: b.endAt, status: b.status };
    void app.changeBlocks(
      { update: [{ id: b.id, startAt: newStart.toISOString(), endAt: newEnd.toISOString(), ...(b.status === "missed" && +newStart > nowMs() ? { status: "planned" as const } : {}) }] },
      `Moved to ${newStart.toLocaleDateString([], { weekday: "short" })} ${timeOf(newStart)}`,
      () => void app.changeBlocks({ update: [{ id: b.id, ...old }] }),
    );
  }

  function onEmpty(e: React.MouseEvent<HTMLDivElement>, day: string) {
    if (e.target !== e.currentTarget) return;
    const r = e.currentTarget.getBoundingClientRect();
    const mins = Math.floor((e.clientY - r.top) / ppm / SNAP) * SNAP;
    const s = at(day, `${String(START_H).padStart(2, "0")}:00`, mins);
    app.open({ kind: "block", day, startAt: s.toISOString() });
  }

  /** Where a drag would land, snapped to the grid, as pixel offsets. */
  function snapped(d: Drag) {
    const dCol = days.length > 1 ? Math.round(d.dCol / d.colW) : 0;
    return { x: dCol * d.colW, y: Math.round(d.dy / ppm / SNAP) * SNAP * ppm };
  }

  const nowD = new Date(now);
  const nowTop = ((nowD.getHours() - START_H) * 60 + nowD.getMinutes()) * ppm;

  return (
    <div className="glass overflow-hidden !rounded-2xl">
      {days.length > 1 && (
        <div className="grid border-b border-line pl-12" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0,1fr))` }}>
          {days.map((d) => {
            const dt = new Date(`${d}T00:00`);
            const isToday = d === app.today;
            return (
              <button
                key={d}
                type="button"
                onClick={() => app.goFocus("day", d)}
                className={`py-2 text-center text-xs hover:bg-accent-soft/50 ${isToday ? "text-accent" : "text-muted"}`}
                aria-label={`Open ${dt.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}`}
              >
                <span className="block font-medium">{dt.toLocaleDateString([], { weekday: "short" })}</span>
                <span className={`mx-auto mt-0.5 grid size-7 place-items-center rounded-full text-sm font-semibold ${isToday ? "bg-primary text-white" : "text-text"}`}>
                  {dt.getDate()}
                </span>
              </button>
            );
          })}
        </div>
      )}
      {anyOff && (
        <div className="relative grid border-b border-white/[0.06] pl-12" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0,1fr))` }}>
          <span className="absolute inset-y-0 left-0 flex w-12 items-center justify-end pr-2 text-right text-[10px] leading-tight text-muted">Off hours</span>
          {offHours.map((l, ci) => (
            <div key={days[ci]} className="flex min-w-0 flex-col gap-1 border-l border-line p-1.5">
              {l.slice(0, 2).map((b) => {
                const t = taskById(app.world, b.taskId);
                const label = b.type === "task" ? (t?.title ?? "Task") : b.title || "Block";
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => app.open({ kind: "block", id: b.id })}
                    title={`${label}, ${timeOf(b.startAt)} – ${timeOf(b.endAt)}`}
                    className="@container flex min-w-0 items-center gap-1.5 rounded-md bg-white/[0.05] px-1.5 py-1 text-left text-[11px] transition-colors hover:bg-white/[0.1]"
                  >
                    {b.status === "done" ? (
                      <Icon name="check" size={11} className="shrink-0 text-[var(--ok)]" />
                    ) : (
                      <span className="size-1.5 shrink-0 rounded-full" style={{ background: t ? P_COLORS[prioTier(t)] : "var(--muted)" }} />
                    )}
                    <span className="min-w-0 flex-1 truncate text-muted">{label}</span>
                    <span className="hidden shrink-0 tabular-nums text-muted/70 @[9rem]:inline">{timeOf(b.startAt)}</span>
                  </button>
                );
              })}
              {l.length > 2 && (
                <button type="button" onClick={() => app.goFocus("day", days[ci])} className="px-1.5 text-left text-[11px] text-muted hover:text-text">
                  {l.length - 2} more
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      <div ref={scrollRef} className={`relative overflow-y-auto ${compactHeader ? "max-h-[70dvh]" : "max-h-[75dvh]"}`}>
        <div className="relative flex box-content" style={{ height, paddingTop: PAD, paddingBottom: PAD }}>
          {/* Hour labels */}
          <div className="w-12 shrink-0 select-none" aria-hidden="true">
            {Array.from({ length: END_H - START_H }, (_, i) => (
              <div key={i} className="relative text-right text-[10px] text-muted" style={{ height: 60 * ppm }}>
                <span className="absolute -top-1.5 right-2">{new Date(2000, 0, 1, START_H + i).toLocaleTimeString([], { hour: "numeric" })}</span>
              </div>
            ))}
          </div>
          <div ref={colsRef} className="relative grid flex-1" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0,1fr))` }}>
            {days.map((d, ci) => {
              const list = byDay[ci];
              const ov = overlaps(list);
              const ln = lanes(list.map((b) => ({ id: b.id, ...place(b, ci) })));
              return (
                <div
                  key={d}
                  className="relative cursor-copy border-l border-line"
                  style={{ backgroundImage: `repeating-linear-gradient(to bottom, var(--border) 0 1px, transparent 1px ${60 * ppm}px)` }}
                  onClick={(e) => onEmpty(e, d)}
                  role="presentation"
                >
                  {d === app.today && nowTop > 0 && nowTop < height && (
                    <div className="pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-[var(--bad)]" style={{ top: nowTop }} aria-hidden="true">
                      <span className="absolute -left-1 -top-1 size-2.5 rounded-full bg-[var(--bad)]" />
                    </div>
                  )}
                  {drag?.moved &&
                    (() => {
                      const b = list.find((x) => x.id === drag.id);
                      if (!b) return null;
                      const p = place(b, ci);
                      const o = snapped(drag);
                      return (
                        <div
                          className="pointer-events-none absolute inset-x-1 z-10 rounded-lg border border-dashed border-accent/60 bg-accent/[0.07] transition-[top] duration-150 ease-out"
                          style={{ top: p.top + o.y, height: p.h, transform: `translateX(${o.x}px)` }}
                          aria-hidden="true"
                        />
                      );
                    })()}
                  {list.map((b) => {
                    const p = place(b, ci);
                    const t = taskById(app.world, b.taskId);
                    const dragging = drag?.id === b.id;
                    const { lane, of } = ln.get(b.id) ?? { lane: 0, of: 1 };
                    const color = b.type === "shift" ? "var(--muted)" : b.type === "break" ? "var(--safe)" : t ? P_COLORS[prioTier(t)] : "var(--accent)";
                    const label = b.type === "task" ? (t?.title ?? "Task") : b.title || (b.type === "shift" ? "Commitment" : "Break");
                    // Too narrow for side by side (week view): stack them with a small offset instead.
                    const stack = of > 1 && colW > 0 && colW / of < 88;
                    const done = b.status === "done";
                    return (
                      <button
                        key={b.id}
                        type="button"
                        className={`@container absolute touch-none overflow-hidden rounded-[10px] py-1 pl-3 pr-1.5 text-left leading-tight focus-visible:z-30 ${
                          dragging && drag.moved ? "!z-40 cursor-grabbing shadow-[0_18px_40px_-12px_rgba(0,0,0,0.7)]" : "cursor-grab shadow-[0_2px_8px_-4px_rgba(0,0,0,0.6)] hover:brightness-125"
                        } ${b.status === "missed" ? "opacity-50" : ""}`}
                        style={{
                          zIndex: dragging && drag.moved ? undefined : 20 + lane,
                          top: p.top,
                          height: p.h,
                          left: stack ? 4 + lane * 12 : `calc(${(lane * 100) / of}% + 4px)`,
                          width: stack ? `calc(100% - ${8 + lane * 12}px)` : `calc(${100 / of}% - ${of > 1 ? 6 : 8}px)`,
                          transform: dragging && drag.moved ? `translate(${drag.dCol}px, ${drag.dy}px) scale(1.02)` : "none",
                          // Glide into place after a drop; follow the pointer exactly while dragging.
                          transition: dragging && drag.moved ? "box-shadow 160ms" : GLIDE,
                          border: `1px solid ${ov.has(b.id) ? "var(--bad)" : `color-mix(in srgb, ${color} ${done ? 18 : 32}%, transparent)`}`,
                          background:
                            b.type === "shift"
                              ? "repeating-linear-gradient(135deg, var(--surface-2) 0 6px, var(--surface) 6px 12px)"
                              : `linear-gradient(180deg, color-mix(in srgb, ${color} ${done ? 12 : 24}%, var(--surface)), color-mix(in srgb, ${color} ${done ? 7 : 14}%, var(--surface)))`,
                          // Stacked cards get a dark edge so each one reads as its own card.
                          outline: stack && lane > 0 ? "1.5px solid var(--bg)" : undefined,
                        }}
                        onPointerDown={(e) => {
                          if (b.status === "done") return;
                          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                          setDrag({ id: b.id, dy: 0, dCol: 0, startY: e.clientY, startX: e.clientX, moved: false, colW: (colsRef.current?.clientWidth ?? 1) / days.length });
                        }}
                        onPointerMove={(e) => {
                          if (!drag || drag.id !== b.id) return;
                          const dy = e.clientY - drag.startY;
                          const dCol = days.length > 1 ? e.clientX - drag.startX : 0;
                          setDrag({ ...drag, dy, dCol, moved: drag.moved || Math.abs(dy) > 6 || Math.abs(dCol) > 6 });
                        }}
                        onPointerUp={() => {
                          if (drag?.id === b.id && drag.moved) commit(b, drag);
                          else app.open({ kind: "block", id: b.id });
                          setDrag(null);
                        }}
                        onPointerCancel={() => setDrag(null)}
                        onClick={(e) => {
                          // Keyboard activation (Enter/Space) has no pointer events.
                          if (e.detail === 0) app.open({ kind: "block", id: b.id });
                        }}
                        onKeyDown={(e) => {
                          if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
                          e.preventDefault();
                          commit(b, { id: b.id, dy: (e.key === "ArrowUp" ? -SNAP : SNAP) * ppm, dCol: 0, startX: 0, startY: 0, moved: true, colW: 1 });
                        }}
                        aria-label={`${label}, ${timeOf(b.startAt)} to ${timeOf(b.endAt)}${b.status !== "planned" ? `, ${b.status}` : ""}${ov.has(b.id) ? ", overlaps another block" : ""}. Arrow keys move it 15 minutes.`}
                      >
                        <span className="absolute inset-y-1 left-1 w-[3px] rounded-full" style={{ background: color, opacity: done ? 0.5 : 1 }} aria-hidden="true" />
                        <span className={`flex min-w-0 gap-x-1.5 ${p.h > 34 ? "flex-col" : "items-center"}`}>
                          <span className="flex min-w-0 items-center gap-1 text-[12px] font-semibold">
                            {done && <Icon name="check" size={12} className="shrink-0 text-[var(--ok)]" />}
                            <span className={`truncate ${done ? "text-muted" : "text-text"} ${b.status === "missed" ? "line-through" : ""}`}>{label}</span>
                          </span>
                          {/* Time shows when there's room: below the title in tall blocks, beside it in wide short ones. */}
                          <span className={`shrink-0 text-[11px] tabular-nums text-muted ${p.h > 34 ? "mt-0.5 hidden @[4.5rem]:block" : "hidden @[11rem]:inline"}`}>
                            {timeOf(b.startAt)} – {timeOf(b.endAt)}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
