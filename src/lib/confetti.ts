/** Tiny dependency-free confetti burst. No-op on the server and for reduced motion. */
const COLORS = ["#a78bfa", "#6c5ce7", "#f16b89", "#e8ad52", "#62a9e8", "#5ed39a"];

let last = { x: 0, y: 0 };
if (typeof document !== "undefined") {
  document.addEventListener("pointerdown", (e) => (last = { x: e.clientX, y: e.clientY }), { capture: true, passive: true });
}

/** Burst from a point (viewport px); defaults to where the user last pressed. */
export function confetti(at?: { x: number; y: number }, count = 28) {
  if (typeof window === "undefined" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const { x, y } = at ?? (last.x || last.y ? last : { x: innerWidth / 2, y: innerHeight / 2 });
  for (let i = 0; i < count; i++) {
    const el = document.createElement("i");
    const s = 5 + Math.random() * 5;
    el.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:${s}px;height:${s * (Math.random() < 0.5 ? 1 : 0.45)}px;background:${COLORS[i % COLORS.length]};border-radius:${Math.random() < 0.4 ? "50%" : "2px"};pointer-events:none;z-index:100`;
    document.body.appendChild(el);
    const a = Math.random() * Math.PI * 2;
    const v = 60 + Math.random() * 110;
    const dx = Math.cos(a) * v;
    const dy = Math.sin(a) * v - 70;
    el.animate(
      [
        { transform: "translate(-50%,-50%) rotate(0deg)", opacity: 1 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${Math.random() * 540}deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate(calc(-50% + ${dx * 1.2}px), calc(-50% + ${dy + 140}px)) rotate(${Math.random() * 720}deg)`, opacity: 0 },
      ],
      { duration: 900 + Math.random() * 500, easing: "cubic-bezier(.2,.7,.3,1)" },
    ).onfinish = () => el.remove();
  }
}
