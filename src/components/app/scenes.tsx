"use client";

import { useId } from "react";

/**
 * Illustrations for the climb metaphor: progress up the mountain is always
 * real focus time, never animation frames.
 */

type Pt = [number, number];

/** Point at fraction p (0..1) along a polyline, measured by length. */
function along(pts: Pt[], p: number): Pt {
  const seg = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]));
  const total = seg.reduce((a, b) => a + b, 0);
  let d = Math.max(0, Math.min(1, p)) * total;
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i] || i === seg.length - 1) {
      const t = seg[i] ? Math.min(1, d / seg[i]) : 0;
      return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t];
    }
    d -= seg[i];
  }
  return pts[pts.length - 1];
}

const toPath = (pts: Pt[]) => pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");

/** Slope of the route at p, in degrees (negative = uphill to the right). */
function slope(pts: Pt[], p: number) {
  const [a, b] = [along(pts, Math.max(0, p - 0.02)), along(pts, Math.min(1, p + 0.02))];
  return (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
}

/** Lean forward into the hill, a little, never backwards. */
const lean = (pts: Pt[], p: number) => Math.max(0, Math.min(12, -slope(pts, p) * 0.3));

/** Rotate a joint around a fixed point in the climber's own units (see .cl-* in globals.css). */
const pivot = (x: number, y: number) => ({ transformOrigin: `${x}px ${y}px`, transformBox: "view-box" as const });
const HIP = pivot(0, -13);
const KNEE = pivot(0.6, -7);
const SHOULDER = pivot(0.8, -21.6);
const ELBOW = pivot(2.6, -17.8);

/** A leg: thigh swings at the hip, shin bends at the knee, boot with a sole. */
function Leg({ side, pants, boot }: { side: "f" | "b"; pants: string; boot: string }) {
  return (
    <g className={`cl-thigh cl-${side}`} style={HIP}>
      <path d="M0 -13 L0.6 -7" stroke={pants} strokeWidth="3.4" strokeLinecap="round" />
      <g className={`cl-shin cl-${side}`} style={KNEE}>
        <path d="M0.6 -7 L0.2 -1.8" stroke={pants} strokeWidth="3" strokeLinecap="round" />
        <path d="M-1 -2.6 h3.2 q2.2 0 2.6 1.7 v0.9 h-5.8 z" fill={boot} />
        <path d="M-1 0 h5.8" stroke="#1d120b" strokeWidth=".8" strokeLinecap="round" />
      </g>
    </g>
  );
}

/** An arm: upper arm swings at the shoulder, forearm at the elbow, glove holds a trekking pole. */
function Arm({ side, sleeve, glove, pole }: { side: "f" | "b"; sleeve: string; glove: string; pole: string }) {
  return (
    <g className={`cl-uarm cl-${side}`} style={SHOULDER}>
      <path d="M0.8 -21.6 L2.6 -17.8" stroke={sleeve} strokeWidth="2.4" strokeLinecap="round" />
      <g className={`cl-farm cl-${side}`} style={ELBOW}>
        <path d="M5.9 -19.4 L8.8 -0.4" stroke={pole} strokeWidth=".9" strokeLinecap="round" />
        <ellipse cx="8.5" cy="-1.6" rx="1.1" ry=".35" fill={pole} />
        <path d="M2.6 -17.8 L5.3 -17" stroke={sleeve} strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="5.7" cy="-16.9" r="1.15" fill={glove} />
      </g>
    </g>
  );
}

/**
 * The climber: a hiker with a beanie, scarf, backpack and two trekking poles; feet at (0,0),
 * facing right. While `moving` it takes slow steps (knees bend, poles plant in opposite phase,
 * scarf flutters); its position glides with session time. Idle, it stands and breathes.
 */
function Climber({ x, y, scale = 1, moving, lean = 0 }: { x: number; y: number; scale?: number; moving?: boolean; lean?: number }) {
  const ink = "#2a1a40";
  return (
    <g style={{ transform: `translate(${x}px, ${y}px) scale(${scale})`, transition: "transform 1s linear" }}>
      <ellipse cx="1.5" cy="0.5" rx="7.5" ry="1.5" fill="rgba(0,0,0,.35)" />
      <g className={moving ? "cl-walk" : "cl-idle"} style={{ transform: `rotate(${lean}deg)`, transformOrigin: "0px 0px", transformBox: "view-box" }}>
        {/* far side, in shadow */}
        <Arm side="b" sleeve="#d4682a" glove="#1f1a45" pole="#8f86b8" />
        <Leg side="b" pants="#2c2560" boot="#4a2e1b" />
        <g className="cl-body" style={HIP}>
          {/* scarf tail, behind everything else on the body */}
          <path className="cl-scarf" style={pivot(-0.6, -23)} d="M-0.6 -23.4 q-3 .3 -5 2.4 l1.1 .7 q1.7 -1.5 3.9 -1.7 z" fill="#3fbf86" />
          {/* backpack with a rolled mat on top */}
          <rect x="-7.8" y="-24" width="6" height="11.2" rx="2.2" fill="#7c5cff" />
          <rect x="-7.2" y="-18.2" width="4.8" height="3.8" rx="1.2" fill="#6847e0" />
          <rect x="-8.4" y="-26" width="7.2" height="2.6" rx="1.3" fill="#f16b89" />
          <path d="M-6.4 -26 v2.6 M-3.2 -26 v2.6" stroke="#c94f6e" strokeWidth=".5" />
          {/* jacket */}
          <path d="M-2.3 -13.4 C-3.1 -17 -2.7 -21 -0.6 -23.1 L2.5 -23.1 C4.1 -21 4.1 -16.4 3.1 -13.4 Z" fill="#ff8c42" />
          <path d="M2.3 -22 C3.4 -20 3.5 -16.8 2.7 -14" stroke="#ffb26b" strokeWidth=".9" fill="none" strokeLinecap="round" />
          <path d="M-1.9 -22.4 Q0.6 -19 -0.4 -14.8" stroke="#5a3fc4" strokeWidth="1" fill="none" strokeLinecap="round" />
          <rect x="-2.5" y="-14.3" width="5.8" height="1.2" rx=".6" fill="#2c2560" />
          {/* scarf band, head, face, beanie */}
          <rect x="-1.1" y="-24" width="4.4" height="1.7" rx=".85" fill="#5ed39a" />
          <circle cx="1.6" cy="-26.6" r="3.5" fill="#ffd7a8" />
          <circle cx="0.3" cy="-26.3" r=".9" fill="#f2b98a" />
          <circle cx="3.5" cy="-26.9" r=".55" fill={ink} />
          <circle cx="3.8" cy="-25.3" r=".8" fill="#ff8fa3" opacity=".55" />
          <circle cx="5.1" cy="-26.1" r=".55" fill="#f2b98a" />
          <path d="M-1.9 -27.2 a3.6 3.6 0 0 1 7.1 -.3 z" fill="#f16b89" />
          <rect x="-2.2" y="-27.9" width="7.6" height="1.5" rx=".75" fill="#ffd1dc" />
          <circle cx="0.7" cy="-31.1" r="1.25" fill="#ffd1dc" />
        </g>
        {/* near side */}
        <Leg side="f" pants="#3f3580" boot="#6b4226" />
        <Arm side="f" sleeve="#ff9a55" glove="#2c2560" pole="#e4ddff" />
      </g>
    </g>
  );
}

/** Today card: compact mountain with three checkpoints at 25/50/75 %. */
export function MiniScene({ progress, moving, fit = "xMaxYMax slice" }: { progress: number; moving?: boolean; fit?: string }) {
  const id = useId().replace(/:/g, "");
  const route: Pt[] = [
    [40, 176],
    [70, 158],
    [96, 150],
    [118, 128],
    [138, 104],
    [146, 82],
    [156, 56],
    [160, 38],
  ];
  const [cx, cy] = along(route, progress);
  const cps = [0.25, 0.5, 0.75].map((q) => ({ q, p: along(route, q), done: progress >= q - 1e-9 }));
  return (
    <svg viewBox="0 0 220 190" preserveAspectRatio={fit} className="size-full" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}a`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6a45c8" />
          <stop offset="1" stopColor="#1d1150" />
        </linearGradient>
        <linearGradient id={`${id}b`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#ffb347" />
          <stop offset="1" stopColor="#ff7ad9" />
        </linearGradient>
        <radialGradient id={`${id}c`}>
          <stop offset="0" stopColor="#ffc66a" stopOpacity=".9" />
          <stop offset="1" stopColor="#ff7ad9" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="186" cy="26" r="26" fill={`url(#${id}c)`} />
      <g fill="#e8d9ff">
        {[[60, 30, 0.9], [98, 18, 0.6], [124, 52, 0.7], [84, 70, 0.5], [204, 64, 0.6], [40, 84, 0.5]].map(([x, y, r]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={r} opacity=".7" />
        ))}
      </g>
      <path d="M30 190 66 138 96 150 128 96 152 40 164 24 176 50 196 86 220 130V190z" fill={`url(#${id}a)`} />
      <path d="M164 24 176 50 196 86 220 130V190H160L166 120 158 70z" fill="#a98bff" opacity=".22" />
      <path d="M0 190V150l34-10 36 20 20 30z" fill="#150c3c" />
      <path d={toPath(route)} fill="none" stroke="#2a1a66" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" opacity=".8" />
      <path d={toPath(route)} fill="none" stroke={`url(#${id}b)`} strokeWidth="2.2" strokeLinecap="round" strokeDasharray="3 6" />
      {cps.map(({ q, p, done }) => (
        <g key={q} transform={`translate(${p[0]} ${p[1]})`}>
          <circle r="4.5" fill={done ? "#ffb347" : "#2a1a66"} stroke="#ffb347" strokeWidth="1.4" />
          {done && <path d="M-2 0l1.4 1.7 2.8-3.4" fill="none" stroke="#3a1d00" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />}
        </g>
      ))}
      <rect x="159" y="10" width="1.3" height="28" fill="#e8d9ff" />
      <path d="M160.3 10l11 3.5-11 3.5z" fill="#ff7ad9" />
      <Climber x={cx} y={cy} scale={0.68} moving={moving} lean={lean(route, progress)} />
    </svg>
  );
}

/**
 * One Thing Mode: a night mountain whose route has a checkpoint per session.
 * `progress` is task progress (0..1); `checkpoints` are fractions along the route.
 */
export function ClimbScene({
  progress,
  checkpoints,
  moving,
  resting,
}: {
  progress: number;
  checkpoints: number[];
  moving: boolean;
  resting?: boolean;
}) {
  const id = useId().replace(/:/g, "");
  const route: Pt[] = [
    [36, 300],
    [110, 286],
    [170, 262],
    [214, 268],
    [262, 236],
    [300, 210],
    [344, 214],
    [384, 180],
    [414, 148],
    [450, 140],
    [480, 112],
    [504, 82],
    [520, 56],
  ];
  const [cx, cy] = along(route, progress);
  const stars = Array.from({ length: 26 }, (_, i) => [((i * 97) % 600) + 8, ((i * 53) % 120) + 8, (i % 3) * 0.4 + 0.6] as const);
  const doneUpTo = Math.max(0, Math.min(1, progress));
  return (
    <svg viewBox="0 0 600 330" preserveAspectRatio="xMaxYMid slice" className="size-full" role="img" aria-label={`Climb progress ${Math.round(doneUpTo * 100)} percent`}>
      <defs>
        <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#120a33" />
          <stop offset=".6" stopColor="#2b1663" />
          <stop offset="1" stopColor="#4d2a86" />
        </linearGradient>
        <linearGradient id={`${id}m1`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7b55d6" />
          <stop offset="1" stopColor="#24145a" />
        </linearGradient>
        <linearGradient id={`${id}m2`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3c2387" />
          <stop offset="1" stopColor="#170c3d" />
        </linearGradient>
        <linearGradient id={`${id}trail`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#ffb347" />
          <stop offset="1" stopColor="#ff7ad9" />
        </linearGradient>
        <radialGradient id={`${id}moon`}>
          <stop offset="0" stopColor="#fff1c9" />
          <stop offset=".35" stopColor="#ffd98a" stopOpacity=".6" />
          <stop offset="1" stopColor="#ff7ad9" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="600" height="330" fill={`url(#${id}sky)`} />
      {stars.map(([x, y, r], i) => (
        <circle key={i} className="scene-star" style={{ animationDelay: `${(i % 7) * 0.4}s` }} cx={x} cy={y} r={r} fill="#fff" />
      ))}
      <circle className="scene-glow" cx="96" cy="70" r="52" fill={`url(#${id}moon)`} />
      <circle cx="96" cy="70" r="15" fill="#fff4d6" />
      {/* Shooting star: invisible most of the cycle, a quick faint streak now and then. */}
      <line className="scene-meteor" x1="380" y1="30" x2="410" y2="22" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" />
      {/* Far clouds drift behind the ridges. */}
      <g className="scene-cloud" style={{ animationDuration: "140s", animationDelay: "-40s" }}>
        <g transform="translate(250 92)">
          <Cloud s={0.9} o={0.16} />
        </g>
      </g>
      <g className="scene-cloud" style={{ animationDuration: "170s", animationDelay: "-110s" }}>
        <g transform="translate(430 60)">
          <Cloud s={0.6} o={0.12} />
        </g>
      </g>
      <path d="M0 330V230l80-50 70 40 90-90 80 60 70-50 90 70 120-40v160z" fill={`url(#${id}m2)`} opacity=".85" />
      {/* A nearer wisp passes in front of the back ridge, behind the main mountain. */}
      <g className="scene-cloud" style={{ animationDuration: "110s", animationDelay: "-70s" }}>
        <g transform="translate(160 168)">
          <Cloud s={1.15} o={0.1} />
        </g>
      </g>
      <path d="M0 330V300l110-20 60-22 44 8 48-32 38-24 44 4 40-34 30-32 36-8 30-28 24-30 16-26 30 40 50 90 40 60V330z" fill={`url(#${id}m1)`} />
      <path d="M520 56l30 40 50 90V330H500l20-150-18-60z" fill="#b69cff" opacity=".18" />
      <path d={toPath(route)} fill="none" stroke="#1d0f4a" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" opacity=".7" />
      <path d={toPath(route)} fill="none" stroke={`url(#${id}trail)`} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="4 8" opacity=".55" />
      <path
        d={toPath(route)}
        fill="none"
        stroke={`url(#${id}trail)`}
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        strokeDasharray={`${doneUpTo} 1`}
        style={{ transition: "stroke-dasharray .8s ease", filter: "drop-shadow(0 0 4px #ff9ad5)" }}
      />
      {checkpoints.map((q, i) => {
        const [x, y] = along(route, q);
        const done = progress >= q - 1e-9;
        const last = i === checkpoints.length - 1;
        return last ? (
          <g key={i} transform={`translate(${x} ${y})`}>
            <rect x="-1" y="-34" width="2" height="34" fill="#efe4ff" />
            <path className="scene-flag" d="M1 -34l18 6-18 6z" fill={done ? "#5ed39a" : "#ff7ad9"} />
            <circle r="5" fill={done ? "#5ed39a" : "#2a1a66"} stroke="#ffd98a" strokeWidth="1.6" />
          </g>
        ) : (
          <g key={i} transform={`translate(${x} ${y})`}>
            <circle r="8" fill={done ? "#ffb347" : "#2a1a66"} stroke="#ffb347" strokeWidth="2" />
            {done ? (
              <path d="M-3.5 0l2.6 3 5.2-6" fill="none" stroke="#3a1d00" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            ) : (
              <circle r="2.5" fill="#ffd9a3" />
            )}
          </g>
        );
      })}
      {resting && (
        <g transform={`translate(${cx - 34} ${cy - 2})`}>
          <path d="M0 0l10-16 10 16z" fill="#ff9f43" opacity=".9" />
          <path d="M6 0l4-7 4 7z" fill="#fff1c9" />
        </g>
      )}
      <Climber x={cx} y={cy} scale={0.95} moving={moving} lean={lean(route, progress)} />
    </svg>
  );
}

/** A soft cloud: overlapping puffs on a flat base, drawn around (0,0). */
function Cloud({ s = 1, o = 0.5 }: { s?: number; o?: number }) {
  return (
    <g transform={`scale(${s})`} fill="#c9b5ff" opacity={o}>
      <ellipse cx="0" cy="6" rx="46" ry="9" />
      <circle cx="-22" cy="0" r="12" />
      <circle cx="0" cy="-6" r="17" />
      <circle cx="22" cy="0" r="12" />
    </g>
  );
}

/** Distant ridges that stretch to any width, for full-bleed backdrops behind the mountain. */
export function Ridges({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 100" preserveAspectRatio="none" className={className} aria-hidden="true">
      <path d="M0 58 34 40 62 50 104 26 140 46 176 34 214 52 252 30 290 48 330 36 368 50 400 40V100H0z" fill="#3a2690" opacity=".35" />
      <path d="M0 74 46 58 88 68 132 52 180 70 226 56 272 72 318 60 362 70 400 62V100H0z" fill="#22155c" opacity=".75" />
      <path d="M0 88 60 80 120 86 190 78 260 88 330 80 400 86V100H0z" fill="#140b38" />
    </svg>
  );
}
