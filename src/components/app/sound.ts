"use client";

/**
 * Web Audio tones (no audio files), as in the prototype. Browsers only allow
 * sound after a user gesture, so the context is unlocked on the first tap.
 */

let ctx: AudioContext | null = null;

export function unlockAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  } catch {
    ctx = null;
  }
  return ctx;
}

function tone(c: AudioContext, f: number, t0: number, d: number, g: number, type: OscillatorType = "sine") {
  const o = c.createOscillator();
  const v = c.createGain();
  o.type = type;
  o.frequency.value = f;
  v.gain.setValueAtTime(0.0001, t0);
  v.gain.exponentialRampToValueAtTime(Math.max(g, 0.0002), t0 + 0.03);
  v.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  o.connect(v);
  v.connect(c.destination);
  o.start(t0);
  o.stop(t0 + d + 0.05);
}

export type SoundKind = "done" | "win" | "move" | "brk";

export function play(kind: SoundKind, cfg: { mute?: boolean; vol?: number }, force = false) {
  const vol = cfg.vol ?? 70;
  if ((cfg.mute && !force) || vol <= 0) return;
  const c = unlockAudio();
  if (!c) return;
  const g = (vol / 100) * 0.3;
  const t = c.currentTime + 0.03;
  if (kind === "done")
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      tone(c, f, t + i * 0.17, 1.5, g);
      tone(c, f * 2, t + i * 0.17, 0.8, g * 0.22);
    });
  else if (kind === "win")
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568].forEach((f, i) => {
      tone(c, f, t + i * 0.14, 1.8, g);
      tone(c, f * 2, t + i * 0.14, 0.9, g * 0.2);
    });
  else if (kind === "move") {
    tone(c, 392, t, 1, g * 0.7, "triangle");
    tone(c, 493.88, t + 0.3, 1.2, g * 0.6, "triangle");
  } else {
    tone(c, 659.25, t, 0.8, g * 0.5);
    tone(c, 987.77, t + 0.2, 1.1, g * 0.4);
  }
}

/** System notification while the tab is in the background (only if the user allowed them). */
export function notify(title: string, body: string) {
  try {
    if (document.hidden && "Notification" in window && Notification.permission === "granted")
      new Notification(title, { body, tag: "focusy-flow", silent: true });
  } catch {
    /* unsupported */
  }
}
