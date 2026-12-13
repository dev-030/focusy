import { ImageResponse } from "next/og";

// Home-screen icon for iOS (and a PNG icon for the web manifest).
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  const r = 56;
  const c = 2 * Math.PI * r;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "radial-gradient(80% 80% at 50% 0%, #2a2260, #0d0b1a)",
        }}
      >
        <svg width="150" height="150" viewBox="0 0 150 150">
          <circle cx="75" cy="75" r={r} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="14" />
          <circle
            cx="75"
            cy="75"
            r={r}
            fill="none"
            stroke="#8b7fff"
            strokeWidth="14"
            strokeLinecap="round"
            strokeDasharray={`${c * 0.72} ${c}`}
            transform="rotate(-90 75 75)"
          />
          <circle cx="75" cy="75" r="16" fill="#a78bfa" />
        </svg>
      </div>
    ),
    size,
  );
}
