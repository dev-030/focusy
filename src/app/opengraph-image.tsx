import { ImageResponse } from "next/og";
import { site } from "@/lib/site";

// Share image used by every page (Open Graph, and X/Twitter as fallback).
export const alt = `${site.name} — task planner, deadline tracker and focus timer`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  const r = 120;
  const c = 2 * Math.PI * r;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 80px",
          color: "#f1effa",
          background:
            "radial-gradient(80% 70% at 75% 10%, rgba(108,92,231,0.55), transparent 70%), #0d0b1a",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", maxWidth: 720 }}>
          <div style={{ display: "flex", fontSize: 34, color: "#a78bfa", fontWeight: 600, letterSpacing: 2 }}>
            {site.name.toUpperCase()}
          </div>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 62, fontWeight: 700, lineHeight: 1.1, marginTop: 24 }}>
            <span>Know what to work on.</span>
            <span style={{ color: "#b9a8ff" }}>Then actually do it.</span>
          </div>
          <div style={{ display: "flex", fontSize: 26, color: "#a09cbc", marginTop: 28, lineHeight: 1.35 }}>
            Planner · Focus timer · Deadlines · Eisenhower Matrix
          </div>
        </div>
        <svg width="260" height="260" viewBox="0 0 300 300">
          <circle cx="150" cy="150" r={r} fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth="14" />
          <circle
            cx="150"
            cy="150"
            r={r}
            fill="none"
            stroke="#8b7fff"
            strokeWidth="14"
            strokeLinecap="round"
            strokeDasharray={`${c * 0.68} ${c}`}
            transform="rotate(-90 150 150)"
          />
          <circle cx="150" cy="150" r="22" fill="#a78bfa" />
        </svg>
      </div>
    ),
    size,
  );
}
