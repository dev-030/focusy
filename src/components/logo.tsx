import Link from "next/link";
import { site } from "@/lib/site";

export function LogoMark({ className = "size-7", gradientId = "logo-grad" }: { className?: string; gradientId?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="12" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="3" />
      <circle
        cx="16"
        cy="16"
        r="12"
        fill="none"
        stroke={`url(#${gradientId})`}
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="56 76"
        transform="rotate(-90 16 16)"
        className="glow-ring"
      />
      <circle cx="16" cy="16" r="3.5" fill="#a78bfa" />
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6c5ce7" />
          <stop offset="1" stopColor="#a78bfa" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function Logo({ gradientId }: { gradientId?: string }) {
  return (
    <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight text-text">
      <LogoMark gradientId={gradientId} />
      <span className="text-lg">{site.name}</span>
    </Link>
  );
}
