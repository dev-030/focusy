"use client";

import { useState } from "react";
import type { TaskDTO } from "@/core/model";
import { openTasks, quad, type Quadrant } from "@/core/engine";
import { useApp } from "../app-context";
import { TaskRow } from "../task-row";
import { Icon, P_COLORS, type IconName } from "../ui";

const Q: Array<[Exclude<Quadrant, "ns">, string, string, IconName, boolean, boolean]> = [
  ["do", "Do", "Important + urgent", "bolt", true, true],
  ["sch", "Schedule", "Important, not urgent", "cal", true, false],
  ["del", "Delegate", "Urgent, not important", "users", false, true],
  ["eli", "Eliminate", "Neither", "trash", false, false],
];

export function MatrixScreen() {
  const app = useApp();
  const open = openTasks(app.world);
  const [over, setOver] = useState<string | null>(null);

  function moveTo(t: TaskDTO, important: boolean | null, urgent: boolean | null) {
    if (t.important === important && t.urgent === urgent) return;
    const prev = { important: t.important, urgent: t.urgent };
    void app.updateTask(t.id, { important, urgent }).then((ok) => {
      if (ok) app.toast(`Moved “${t.title}”`, { undo: () => void app.updateTask(t.id, prev) });
    });
  }

  const dropProps = (key: string, important: boolean | null, urgent: boolean | null) => ({
    onDragOver: (e: React.DragEvent) => {
      if (e.dataTransfer.types.includes("text/focusy-task")) {
        e.preventDefault();
        setOver(key);
      }
    },
    onDragLeave: () => setOver(null),
    onDrop: (e: React.DragEvent) => {
      setOver(null);
      const t = open.find((x) => x.id === e.dataTransfer.getData("text/focusy-task"));
      if (t) moveTo(t, important, urgent);
    },
  });

  const ns = open.filter((t) => quad(t) === "ns");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-3xl font-semibold tracking-tight">Matrix</h1>
        <button type="button" className="btn btn-primary" onClick={() => app.open({ kind: "task" })}>
          <Icon name="plus" size={18} /> Add
        </button>
      </div>
      <p className="hint -mt-3">Quadrants come only from Important and Urgent. Labels are suggestions: nothing is deleted or delegated for you. Drag tasks between quadrants, or use Move.</p>

      <div className="grid gap-4 md:grid-cols-2">
        {Q.map(([k, name, sub, icon, imp, urg], i) => {
          const list = open.filter((t) => quad(t) === k);
          return (
            <section
              key={k}
              aria-labelledby={`q-${k}`}
              className={`panel flex flex-col p-4 transition-colors sm:p-5 ${over === k ? "!border-accent" : ""}`}
              style={{ borderTop: `3px solid ${P_COLORS[i]}` }}
              {...dropProps(k, imp, urg)}
            >
              <div className="mb-3 flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl" style={{ background: `color-mix(in srgb, ${P_COLORS[i]} 16%, transparent)`, color: P_COLORS[i] }}>
                  <Icon name={icon} size={20} />
                </span>
                <div className="flex-1">
                  <h2 id={`q-${k}`} className="font-semibold">
                    P{i + 1} · {name}
                  </h2>
                  <p className="hint text-xs">
                    {sub} · {list.length} task{list.length === 1 ? "" : "s"}
                  </p>
                </div>
              </div>
              <div className="flex-1 space-y-2">
                {list.length ? list.map((t) => <MatrixItem key={t.id} t={t} onMove={moveTo} />) : <p className="py-4 text-center text-sm text-muted">No tasks here.</p>}
              </div>
              <button
                type="button"
                className="btn btn-quiet btn-sm mt-3 self-start"
                onClick={() => app.open({ kind: "task", pre: { important: imp, urgent: urg } })}
              >
                <Icon name="plus" size={16} /> Add task
              </button>
            </section>
          );
        })}
      </div>

      <section aria-labelledby="q-ns" className={`panel p-4 sm:p-5 ${over === "ns" ? "!border-accent" : ""}`} {...dropProps("ns", null, null)}>
        <h2 id="q-ns" className="mb-3 font-semibold">
          Not set <span className="text-sm font-normal text-muted">· needs classification</span>
        </h2>
        {ns.length ? (
          <div className="grid gap-2 md:grid-cols-2">
            {ns.map((t) => (
              <MatrixItem key={t.id} t={t} onMove={moveTo} />
            ))}
          </div>
        ) : (
          <p className="hint">Everything is classified.</p>
        )}
      </section>
    </div>
  );
}

function MatrixItem({ t, onMove }: { t: TaskDTO; onMove: (t: TaskDTO, i: boolean | null, u: boolean | null) => void }) {
  const cur = quad(t);
  return (
    <div className="group relative [&>div:first-child]:pr-28">
      <TaskRow t={t} compact draggable />
      <select
        // Mouse users see it on hover/focus; touch screens have no hover, so it stays visible there.
        className="absolute right-2 top-2 h-8 w-[5.5rem] cursor-pointer rounded-lg border border-line bg-bg-raised px-2 text-xs text-muted transition-opacity hover:text-text [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100"
        aria-label={`Move “${t.title}” to another quadrant`}
        value=""
        onChange={(e) => {
          const v = e.target.value as Quadrant;
          const m = { do: [true, true], sch: [true, false], del: [false, true], eli: [false, false], ns: [null, null] }[v] as [boolean | null, boolean | null];
          onMove(t, m[0], m[1]);
        }}
      >
        <option value="" disabled>
          Move…
        </option>
        {(
          [
            ["do", "P1 · Do"],
            ["sch", "P2 · Schedule"],
            ["del", "P3 · Delegate"],
            ["eli", "P4 · Eliminate"],
            ["ns", "Not set"],
          ] as const
        )
          .filter(([k]) => k !== cur)
          .map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
      </select>
    </div>
  );
}
