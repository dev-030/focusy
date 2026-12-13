import Link from "next/link";
import { Logo } from "@/components/logo";
import { legalNav, nav, site } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr]">
        <div className="space-y-3">
          <Logo gradientId="logo-grad-footer" />
          <p className="max-w-xs text-sm text-muted">Simple outside. Powerful inside.</p>
          <p className="text-xs text-muted">
            {site.status} — web first, then iOS and Android.
          </p>
        </div>
        <FooterColumn title="Product" links={nav} />
        {legalNav.length > 0 ? (
          <FooterColumn title="Legal" links={legalNav} />
        ) : (
          <div>
            <h2 className="mb-3 text-sm font-semibold text-text">Legal</h2>
            <p className="text-sm text-muted">Privacy policy and terms will be published before the beta opens.</p>
          </div>
        )}
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-6xl px-4 py-6 text-xs text-muted sm:px-6">
          © {site.name}. All rights reserved.
        </p>
      </div>
    </footer>
  );
}

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: ReadonlyArray<{ href: string; label: string }>;
}) {
  return (
    <div>
      <h2 className="mb-3 text-sm font-semibold text-text">{title}</h2>
      <ul className="space-y-2">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="text-sm text-muted transition-colors hover:text-text">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
