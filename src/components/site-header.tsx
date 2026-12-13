import Link from "next/link";
import { CloseOnNavigate } from "@/components/close-on-navigate";
import { Logo } from "@/components/logo";
import { ButtonLink } from "@/components/ui";
import { nav } from "@/lib/site";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />

        <nav aria-label="Main" className="hidden items-center gap-8 md:flex">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm text-muted transition-colors hover:text-text"
            >
              {item.label}
            </Link>
          ))}
          <Link href="/#launch" className="text-sm text-muted transition-colors hover:text-text">
            Launch status
          </Link>
          <ButtonLink href="/dashboard" size="sm">
            Dashboard
          </ButtonLink>
        </nav>

        {/* Mobile menu: native <details>, works without JavaScript. */}
        <details className="group relative md:hidden">
          <summary
            className="flex size-11 cursor-pointer list-none items-center justify-center rounded-xl border border-line text-text [&::-webkit-details-marker]:hidden"
            aria-label="Open menu"
          >
            <svg viewBox="0 0 24 24" className="size-5 group-open:hidden" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <svg viewBox="0 0 24 24" className="hidden size-5 group-open:block" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </summary>
          <nav aria-label="Main mobile">
            <CloseOnNavigate className="card-surface absolute right-0 top-14 flex w-56 flex-col gap-1 rounded-2xl p-2 shadow-2xl">
              {nav.map((item) => (
                <Link key={item.href} href={item.href} className="rounded-xl px-4 py-3 text-text hover:bg-card-2">
                  {item.label}
                </Link>
              ))}
              <Link href="/#launch" className="rounded-xl px-4 py-3 text-text hover:bg-card-2">
                Launch status
              </Link>
              <Link href="/dashboard" className="rounded-xl bg-primary px-4 py-3 font-medium text-white">
                Dashboard
              </Link>
            </CloseOnNavigate>
          </nav>
        </details>
      </div>
    </header>
  );
}
