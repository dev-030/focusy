import Link from "next/link";
import type { ReactNode } from "react";

type ButtonLinkProps = {
  href: string;
  children: ReactNode;
  variant?: "primary" | "ghost";
  size?: "sm" | "md";
};

export function ButtonLink({ href, children, variant = "primary", size = "md" }: ButtonLinkProps) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-full font-medium transition-[background,box-shadow,color,transform] duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-95 motion-reduce:transform-none";
  const sizes = { sm: "h-9 px-4 text-sm", md: "h-12 px-6 text-[15px]" };
  const variants = {
    primary:
      "bg-primary text-white shadow-[0_0_24px_rgba(108,92,231,0.45)] hover:bg-[#7a6bf0] hover:shadow-[0_0_32px_rgba(124,108,240,0.6)]",
    ghost: "border border-line-strong text-text hover:bg-card",
  };
  return (
    <Link href={href} className={`${base} ${sizes[size]} ${variants[variant]}`}>
      {children}
    </Link>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="mb-3 text-sm font-semibold text-accent">{children}</p>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  intro,
  center = false,
}: {
  eyebrow?: string;
  title: string;
  intro?: string;
  center?: boolean;
}) {
  return (
    <div className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{title}</h2>
      {intro && <p className="mt-4 text-lg text-pretty text-muted">{intro}</p>}
    </div>
  );
}

/**
 * Thin glowing progress line. Never relies on color alone: it exposes
 * progressbar semantics and an optional visible text label.
 */
export function ProgressLine({
  value,
  label,
  showText = true,
}: {
  value: number;
  label: string;
  showText?: boolean;
}) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div>
      <div
        className="progress-track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div className="progress-fill" style={{ width: `${pct}%` }} />
      </div>
      {showText && <p className="mt-1.5 text-xs text-muted">{pct}% done</p>}
    </div>
  );
}

export function PageHeader({ eyebrow, title, intro }: { eyebrow?: string; title: string; intro?: string }) {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-10 pt-16 sm:px-6 sm:pt-24">
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">{title}</h1>
      {intro && <p className="mt-5 max-w-2xl text-lg text-pretty text-muted">{intro}</p>}
    </div>
  );
}
