import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { PageHeader } from "@/components/ui";
import { breadcrumbs, pageMetadata } from "@/lib/seo";
import { site } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Support",
  description:
    "Get help with Focusy: find answers in the FAQ or contact support, and see which details help us solve an issue faster.",
  path: "/support",
});

// From Material doc 09: "Support intake fields".
const include = [
  "App version and platform (web, iOS, or Android)",
  "Device model and browser, if relevant",
  "Roughly when the problem happened",
  "Steps to reproduce it",
  "Screenshots, with any sensitive information removed",
  "Sync status shown in the app",
];

export default function SupportPage() {
  return (
    <>
      <JsonLd data={breadcrumbs([{ name: "Support", path: "/support" }])} />
      <PageHeader
        eyebrow="Support"
        title="Get help with Focusy"
        intro="Many answers are already in the FAQ. If you still need a hand, contact us and we'll get back to you."
      />
      <div className="mx-auto grid max-w-6xl gap-6 px-4 pb-24 sm:px-6 md:grid-cols-2">
        <section className="reveal card-surface rounded-3xl p-8" aria-labelledby="contact-title">
          <h2 id="contact-title" className="text-xl font-semibold">
            Contact us
          </h2>
          {site.supportEmail ? (
            <p className="mt-3 text-muted">
              Email{" "}
              <a href={`mailto:${site.supportEmail}`} className="text-accent underline-offset-4 hover:underline">
                {site.supportEmail}
              </a>
              .
            </p>
          ) : (
            <p className="mt-3 text-muted">
              Our support address will be published here before the beta opens.
            </p>
          )}
          <p className="mt-6 text-sm text-muted">
            Before clearing app data or reinstalling, please contact us so we can make sure your work is backed
            up first.
          </p>
          <Link href="/faq" className="mt-6 inline-block text-sm text-accent underline-offset-4 hover:underline">
            Browse the FAQ →
          </Link>
        </section>

        <section className="reveal card-surface rounded-3xl p-8" aria-labelledby="include-title">
          <h2 id="include-title" className="text-xl font-semibold">
            Help us help you faster
          </h2>
          <p className="mt-3 text-muted">When you get in touch, please include:</p>
          <ul className="mt-4 space-y-2.5">
            {include.map((i) => (
              <li key={i} className="flex gap-3 text-sm">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                {i}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
