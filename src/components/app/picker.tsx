"use client";

import { useMemo, useState } from "react";
import type { TaskDTO } from "@/core/model";
import type { Severity } from "@/core/engine";
import {
  type BlockInfo,
  bucketList,
  dmin,
  dueText,
  feas,
  fmt,
  ms,
  nearestFree,
  nowMs,
  openTasks,
  pkBuild,
  remaining,
  sev,
  sugMin,
  taskById,
} from "@/core/engine";
import { useApp, useNow } from "./app-context";
import { FeasTag, Icon, PrioTag, SectionTitle, SevTag, Sheet, dayShort, timeOf } from "./ui";

/** Only flag deadline urgency when it needs attention; "upcoming"/"safe" add noise. */
const LOUD: Severity[] = ["emg", "urg"];
const loud = (t: TaskDTO, now: Date) => LOUD.includes(sev(t, now));

export function Picker() {
  const app = useApp();
  const [q, setQ] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [dlCount, setDlCount] = useState(6);
  const [allCount, setAllCount] = useState(40);
  const [sel, setSel] = useState<string | null>(null);
  const nowTick = useNow(60_000);
  const now = useMemo(() => new Date(nowTick), [nowTick]);
  const B = useMemo(() => pkBuild(app.world, now, app.session.session?.blockId), [app.world, now, app.session.session?.blockId]);
  const chosen = app.oneThingId;

  /** Pick a task: if it's scheduled now or later today, choose it with its block; otherwise show options. */
  function choose(t: TaskDTO, info: BlockInfo | null) {
    if (info && info.k !== "done") {
      void app.setOneThing(app.today, t.id);
      app.close();
      app.toast(`“${t.title}” is your One Thing`);
    } else setSel(t.id);
  }

  function start(t: TaskDTO, info: BlockInfo | null) {
    void app.setOneThing(app.today, t.id);
    const live = info && ms(info.b.endAt) > nowMs() ? info.b.id : null;
    app.startFocus({ taskId: t.id, blockId: live, min: live ? undefined : sugMin(app.world, t) });
  }

  if (sel) {
    const t = taskById(app.world, sel);
    if (t) return <Detail t={t} onBack={() => setSel(null)} />;
  }

  const rowT = (t: TaskDTO, opts: { feas?: boolean; rec?: boolean } = {}) => {
    const f = opts.feas && t.dueDate && t.estMin > 0 ? feas(app.world, t, now) : null;
    const r = remaining(t);
    return (
      <Row
        key={t.id}
        active={t.id === chosen}
        rec={opts.rec}
        onPick={() => choose(t, null)}
        onPlay={() => start(t, null)}
        title={t.title}
        tags={
          <>
            <PrioTag t={t} />
            {loud(t, now) && <SevTag t={t} now={now} />}
            {f && (f.st === "no" || f.st === "risk") && <FeasTag st={f.st} extra={f.st === "no" && f.short ? `, ${fmt(f.short)} short` : ""} />}
          </>
        }
        sub={[t.dueDate ? `Due ${dayShort(t.dueDate)}, ${dueText(t, now)}` : "No deadline", r !== null ? `${fmt(r)} left` : ""].filter(Boolean).join(" · ")}
      />
    );
  };

  const rowB = (x: BlockInfo, rec: boolean) => (
    <Row
      key={x.b.id}
      active={x.t.id === chosen}
      rec={rec}
      muted={x.k === "done" || x.k === "miss"}
      sub={`${timeOf(x.b.startAt)} – ${timeOf(x.b.endAt)}, ${dmin(x.b)} min`}
      onPick={x.k === "done" ? undefined : () => choose(x.t, x)}
      onPlay={x.k === "done" ? undefined : () => start(x.t, x)}
      title={x.t.title}
      tags={
        <>
          <PrioTag t={x.t} />
          {x.k === "cur" && (
            <span className="tag" style={{ "--c": "var(--ok)" } as React.CSSProperties}>
              Now
            </span>
          )}
          {x.k === "miss" && (
            <span className="tag" style={{ "--c": "var(--bad)" } as React.CSSProperties}>
              Missed
            </span>
          )}
          {loud(x.t, now) && <SevTag t={x.t} now={now} />}
        </>
      }
    />
  );

  const query = q.trim().toLowerCase();
  const rows = B.blocks.filter((x) => x.k !== "done");
  const doneRows = B.blocks.filter((x) => x.k === "done");
  const D = B.dls.filter((t) => !B.inA.has(t.id));
  const all = bucketList(app.world);
  const bestInfo = B.best?.info;

  return (
    <Sheet
      title="Choose your next focus task"
      onClose={app.close}
      size="lg"
      footer={
        <>
          <button type="button" className="btn btn-ghost sm:mr-auto" onClick={() => app.open({ kind: "task" })}>
            <Icon name="plus" size={18} /> New task
          </button>
          {chosen && (
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => {
                void app.clearOneThing(app.today);
                app.close();
              }}
            >
              Clear One Thing
            </button>
          )}
          <button type="button" className="btn btn-ghost" onClick={app.close}>
            Close
          </button>
        </>
      }
    >
      <div className="sticky top-0 z-10 -mx-1 bg-bg-raised px-1 pb-4">
        <div className="relative">
          <Icon name="search" size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="search"
            className="field pl-10"
            placeholder={`Search ${openTasks(app.world).length} tasks`}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search tasks"
            autoComplete="off"
          />
        </div>
      </div>

      {query ? (
        (() => {
          const L = all.filter((t) => t.title.toLowerCase().includes(query) || t.notes.toLowerCase().includes(query));
          return (
            <section>
              <SectionTitle count={L.length}>Search results</SectionTitle>
              {L.length ? <div className="space-y-2">{L.slice(0, 30).map((t) => rowT(t, { feas: true, rec: t.id === B.bk }))}</div> : <p className="hint">No matching open tasks.</p>}
              {L.length > 30 && <p className="hint mt-2">Showing 30 of {L.length}. Refine your search.</p>}
            </section>
          );
        })()
      ) : (
        <div className="space-y-7">
          <section>
            <SectionTitle icon="cal" count={rows.length}>
              Today&rsquo;s scheduled tasks
            </SectionTitle>
            {rows.length ? (
              <div className="space-y-1.5">{rows.map((x) => rowB(x, B.bk === x.t.id && (!bestInfo || bestInfo.b.id === x.b.id)))}</div>
            ) : (
              <p className="hint">Nothing left on today&rsquo;s schedule.</p>
            )}
            {doneRows.length > 0 && (
              <details className="mt-3">
                <summary className="cursor-pointer text-sm text-muted">{doneRows.length} completed today</summary>
                <div className="mt-2 space-y-2">{doneRows.map((x) => rowB(x, false))}</div>
              </details>
            )}
          </section>

          <section>
            <SectionTitle icon="flame" count={D.length}>
              Deadlines requiring attention
            </SectionTitle>
            {D.length ? (
              <div className="space-y-1.5">{D.slice(0, dlCount).map((t) => rowT(t, { feas: true, rec: t.id === B.bk }))}</div>
            ) : (
              <p className="hint">No other unfinished deadlines.</p>
            )}
            {D.length > dlCount && (
              <button type="button" className="btn btn-ghost btn-sm mt-3" onClick={() => setDlCount((n) => n + 10)}>
                Show {Math.min(10, D.length - dlCount)} more deadlines
              </button>
            )}
          </section>

          {B.best && !B.inA.has(B.best.t.id) && !D.slice(0, dlCount).some((t) => t.id === B.bk) && (
            <section>
              <SectionTitle>Also recommended</SectionTitle>
              {rowT(B.best.t, { feas: true, rec: true })}
            </section>
          )}

          <section>
            <SectionTitle icon="task">All other tasks</SectionTitle>
            {!showAll ? (
              <button type="button" className="btn btn-ghost w-full" onClick={() => setShowAll(true)}>
                View all tasks ({B.total})
              </button>
            ) : (
              <div className="space-y-2">
                {all.slice(0, allCount).map((t) => rowT(t, { rec: t.id === B.bk }))}
                <div className="flex flex-wrap gap-2 pt-1">
                  {all.length > allCount && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAllCount((n) => n + 40)}>
                      Show {Math.min(40, all.length - allCount)} more
                    </button>
                  )}
                  <button type="button" className="btn btn-quiet btn-sm" onClick={() => setShowAll(false)}>
                    Collapse list
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </Sheet>
  );
}

/** Chosen task isn't scheduled today: focus now, add it to today's plan, or just set it. */
function Detail({ t, onBack }: { t: TaskDTO; onBack: () => void }) {
  const app = useApp();
  const r = remaining(t);
  const sm = sugMin(app.world, t);
  function addToPlan() {
    const dur = Math.max(15, Math.ceil(sm / 15) * 15);
    const s = nearestFree(app.world, app.today, dur, new Date());
    if (!s) return app.toast("No free time left today for this session.", { tone: "error" });
    void app.setOneThing(app.today, t.id);
    void app.changeBlocks(
      { create: [{ taskId: t.id, type: "task", startAt: s.toISOString(), endAt: new Date(+s + dur * 6e4).toISOString(), origin: "manual" }] },
      `Added to today at ${timeOf(s)}`,
    );
    app.close();
  }
  return (
    <Sheet title={t.title} onClose={app.close} size="md">
      <div className="space-y-4">
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <PrioTag t={t} long />
          {t.dueDate ? `Due ${dayShort(t.dueDate)} · ${dueText(t)}` : "Flexible"}
          {r !== null && ` · ${fmt(r)} left`}
        </p>
        <p className="hint">This task isn&rsquo;t scheduled today. Fixed commitments stay untouched.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              void app.setOneThing(app.today, t.id);
              app.startFocus({ taskId: t.id, min: sm });
            }}
          >
            <Icon name="play" size={16} filled /> Focus now · {sm} min
          </button>
          <button type="button" className="btn btn-ghost" onClick={addToPlan}>
            Add to today&rsquo;s plan
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              void app.setOneThing(app.today, t.id);
              app.close();
              app.toast(`“${t.title}” is your One Thing`);
            }}
          >
            Just set as One Thing
          </button>
          <button type="button" className="btn btn-quiet" onClick={onBack}>
            <Icon name="chevL" size={18} /> Back
          </button>
        </div>
      </div>
    </Sheet>
  );
}

function Row(props: {
  title: string;
  tags: React.ReactNode;
  sub?: string;
  rec?: boolean;
  active?: boolean;
  muted?: boolean;
  onPick?: () => void;
  onPlay?: () => void;
}) {
  const body = (
    <>
      <span className="flex items-center gap-2">
        <span className={`truncate font-medium ${props.muted ? "text-muted line-through decoration-1" : ""}`}>{props.title}</span>
        {props.rec && (
          <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--p2)]">
            <Icon name="bolt" size={12} /> Recommended
          </span>
        )}
        {props.active && !props.rec && <span className="shrink-0 text-xs font-medium text-accent">Current</span>}
      </span>
      <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
        {props.tags}
        {props.sub && <span>{props.sub}</span>}
      </span>
    </>
  );
  return (
    <div
      className={`group flex items-center gap-3 rounded-xl py-3 pl-4 pr-3 transition-colors ${
        props.rec
          ? "bg-[var(--p2)]/[0.07] shadow-[inset_3px_0_0_var(--p2)]"
          : props.active
            ? "bg-accent/10 shadow-[inset_3px_0_0_var(--accent)]"
            : "bg-white/[0.035] hover:bg-white/[0.07]"
      }`}
    >
      {props.onPick ? (
        <button type="button" onClick={props.onPick} className="min-w-0 flex-1 rounded-lg text-left" aria-label={`Select ${props.title}`}>
          {body}
        </button>
      ) : (
        <div className="min-w-0 flex-1">{body}</div>
      )}
      {props.onPlay ? (
        <button
          type="button"
          onClick={props.onPlay}
          aria-label={`Start focus: ${props.title}`}
          className="grid size-9 shrink-0 place-items-center rounded-full bg-accent/15 text-accent transition group-hover:bg-primary group-hover:text-white focus-visible:bg-primary focus-visible:text-white active:scale-95"
        >
          <Icon name="play" size={14} filled />
        </button>
      ) : (
        <span className="grid size-9 place-items-center text-[var(--ok)]" aria-hidden="true">
          <Icon name="check" size={18} />
        </span>
      )}
    </div>
  );
}
