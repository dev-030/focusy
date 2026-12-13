"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal, flushSync } from "react-dom";

type Drag = {
  id: string;
  from: number;
  pid: number;
  x0: number;
  y0: number;
  dx: number;
  dy: number;
  rects: DOMRect[];
  active: boolean;
  zone: boolean;
  /** Where the lifted card flies on release, and whether the new order is saved after. */
  settle?: { x: number; y: number; commit: boolean; to: number };
};

const EASE = "cubic-bezier(0.2, 0, 0, 1)";
const MS = 220;

/**
 * Board-style reordering for a vertical list: the card lifts and follows the pointer,
 * the other rows slide aside, and on release the card glides into its slot.
 * Mouse drags start anywhere on a row; touch starts from `[data-grip]` so the list still scrolls.
 * Anything marked `[data-nodrag]` (buttons that do something else) never starts a drag.
 */
export function useSortable({
  ids,
  enabled,
  onMove,
  zone,
}: {
  ids: string[];
  enabled: boolean;
  /** `to` is the item's final index. */
  onMove: (id: string, to: number) => void;
  /** Optional drop target outside the list (e.g. the climb scene). */
  zone?: { selector: string; onHover: (over: boolean) => void; onDrop: (id: string) => void };
}) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const [list, setList] = useState<HTMLElement | null>(null);
  const rows = () => [...(list?.querySelectorAll<HTMLElement>(":scope > [data-id]") ?? [])];

  let target = drag?.from ?? -1;
  if (drag?.settle) target = drag.settle.to;
  else if (drag?.active && !drag.zone) {
    const r = drag.rects[drag.from];
    const mid = r.top + r.height / 2 + drag.dy;
    target = drag.rects.reduce((n, q, j) => (j !== drag.from && q.top + q.height / 2 < mid ? n + 1 : n), 0);
  }
  const slotY = (d: Drag, t: number) =>
    t > d.from ? d.rects[t].bottom - d.rects[d.from].bottom : t < d.from ? d.rects[t].top - d.rects[d.from].top : 0;
  const shift = (j: number) => {
    if (!drag?.active) return 0;
    if (j === drag.from) return slotY(drag, target);
    const gap = drag.rects.length > 1 ? drag.rects[1].top - drag.rects[0].bottom : 0;
    const h = drag.rects[drag.from].height + gap;
    return drag.from < j && j <= target ? -h : target <= j && j < drag.from ? h : 0;
  };

  function finish(d: Drag, commit: boolean) {
    const r = d.rects[d.from];
    const to = commit ? target : d.from;
    zone?.onHover(false);
    setDrag({ ...d, zone: false, settle: { x: r.left, y: r.top + slotY(d, to), commit, to } });
    setTimeout(() => {
      if (commit && to !== d.from) onMove(d.id, to);
      setDrag(null);
    }, MS);
  }

  // Escape puts the card back; no text selection while a card is lifted.
  useEffect(() => {
    if (!drag?.active || drag.settle) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && finish(drag, false);
    document.addEventListener("keydown", onKey);
    document.documentElement.classList.add("dnd-dragging");
    return () => {
      document.removeEventListener("keydown", onKey);
      document.documentElement.classList.remove("dnd-dragging");
    };
  });

  return {
    bindList: setList,
    lifted: drag?.active ? drag.from : -1,

    /** Grip handle arrow keys. */
    keyMove(id: string, to: number) {
      if (to < 0 || to >= ids.length) return;
      // Slide rows from where they were to where they now are (FLIP).
      const before = new Map(rows().map((el) => [el.dataset.id!, el.getBoundingClientRect().top]));
      flushSync(() => onMove(id, to));
      for (const el of rows()) {
        const d = (before.get(el.dataset.id!) ?? 0) - el.getBoundingClientRect().top;
        if (d) el.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], { duration: MS, easing: EASE });
      }
      requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-grip="${id}"]`)?.focus());
    },

    item(i: number) {
      const id = ids[i];
      return {
        "data-id": id,
        style: {
          transform: `translateY(${shift(i)}px)`,
          transition: drag?.active ? `transform ${MS}ms ${EASE}` : undefined,
        } as CSSProperties,
        onPointerDown(e: React.PointerEvent<HTMLElement>) {
          const el = e.target as HTMLElement;
          if (!enabled || drag || e.button !== 0 || el.closest("[data-nodrag]") || (e.pointerType !== "mouse" && !el.closest("[data-grip]"))) return;
          const rects = rows().map((n) => n.getBoundingClientRect());
          setDrag({ id, from: i, pid: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, rects, active: false, zone: false });
        },
        onPointerMove(e: React.PointerEvent<HTMLElement>) {
          if (!drag || drag.pid !== e.pointerId || drag.settle) return;
          const dx = e.clientX - drag.x0;
          const dy = e.clientY - drag.y0;
          // A small dead zone so clicks and taps never turn into drags.
          if (!drag.active && Math.hypot(dx, dy) < 5) return;
          // Capture only once it's a real drag, so a plain click still reaches the button under the pointer.
          if (!drag.active) e.currentTarget.setPointerCapture(e.pointerId);
          const s = zone && document.querySelector(zone.selector)?.getBoundingClientRect();
          const over = !!s && e.clientX >= s.left && e.clientX <= s.right && e.clientY >= s.top && e.clientY <= s.bottom;
          if (over !== drag.zone) zone?.onHover(over);
          setDrag({ ...drag, dx, dy, active: true, zone: over });
        },
        onPointerUp(e: React.PointerEvent<HTMLElement>) {
          if (!drag || drag.pid !== e.pointerId || drag.settle) return;
          if (!drag.active) return setDrag(null);
          if (drag.zone && zone) {
            zone.onHover(false);
            setDrag(null);
            return zone.onDrop(drag.id);
          }
          finish(drag, true);
        },
        onPointerLeave() {
          if (drag && !drag.active) setDrag(null);
        },
        onPointerCancel() {
          if (!drag?.active) return setDrag(null);
          finish(drag, false);
        },
      };
    },

    /** The lifted card, drawn above everything and following the pointer. */
    ghost(content: (i: number) => ReactNode) {
      if (!drag?.active) return null;
      const g = drag.rects[drag.from];
      return createPortal(
        <div
          inert
          aria-hidden="true"
          className="pointer-events-none fixed z-[80] rounded-xl bg-bg-raised/95 text-text shadow-[0_22px_45px_-14px_rgba(0,0,0,0.75),0_0_0_1px_rgba(167,139,250,0.35)] backdrop-blur-xl [animation:dnd-lift_.18s_cubic-bezier(.2,0,0,1)_both]"
          style={{
            width: g.width,
            left: drag.settle ? drag.settle.x : g.left + drag.dx,
            top: drag.settle ? drag.settle.y : g.top + drag.dy,
            transform: drag.settle ? "none" : drag.zone ? "scale(0.9)" : "scale(1.03) rotate(-1deg)",
            opacity: drag.zone ? 0.85 : 1,
            transition: drag.settle ? `left ${MS}ms ${EASE}, top ${MS}ms ${EASE}, transform ${MS}ms ${EASE}` : `transform 160ms ${EASE}, opacity 160ms`,
          }}
        >
          {content(drag.from)}
        </div>,
        // Inside the app root so the ghost keeps the theme colours.
        document.querySelector(".app-root") ?? document.body,
      );
    },
  };
}

/** Classes for a sortable row: the lifted row's slot shows as a dashed outline. */
export const sortRow = (lifted: boolean) =>
  lifted ? "bg-accent/[0.06] outline-dashed outline-1 -outline-offset-1 outline-accent/40 [&>*]:invisible" : "bg-white/[0.04] hover:bg-white/[0.08]";
