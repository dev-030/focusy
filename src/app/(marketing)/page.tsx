import { ButtonLink, Eyebrow, SectionHeading } from "@/components/ui";
import { DeadlinePreview, FocusRing, MatrixPreview, TodayPreview } from "@/components/visuals";
import { features, principles } from "@/content/features";
import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { MergeStory } from "@/components/scroll-fx";
import type { CSSProperties } from "react";

const nth = (i: number) => ({ "--i": i }) as CSSProperties;
import { site } from "@/lib/site";
import { organizationId, pageMetadata, websiteId } from "@/lib/seo";

export const metadata = pageMetadata({
  title: site.seoTitle,
  description: site.description,
  path: "/",
});

const homeSchema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": organizationId,
      name: site.name,
      url: site.url,
      logo: `${site.url}/apple-icon`,
    },
    {
      "@type": "WebSite",
      "@id": websiteId,
      name: site.name,
      url: site.url,
      description: site.description,
      publisher: { "@id": organizationId },
      inLanguage: "en",
    },
    {
      "@type": "SoftwareApplication",
      name: site.name,
      description: site.description,
      url: site.url,
      applicationCategory: "ProductivityApplication",
      // Web launches first; add "iOS" and "Android" once the apps ship.
      operatingSystem: "Web",
      featureList: features.map((f) => `${f.name}: ${f.summary}`),
      publisher: { "@id": organizationId },
    },
  ],
};

export default function Home() {
  return (
    <>
      <JsonLd data={homeSchema} />
      {/* Hero */}
      <section className="relative mx-auto grid max-w-6xl items-center gap-14 overflow-x-clip px-4 pb-20 pt-16 sm:px-6 sm:pt-24 lg:grid-cols-[1.1fr_1fr]">
        <div className="orb -left-10 top-10 size-72 bg-primary/30" aria-hidden="true" />
        <div className="orb right-0 top-40 size-64 bg-[#f0a6ff]/15 [animation-delay:-5s]" aria-hidden="true" />
        <div className="relative">
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-line bg-card/60 px-3 py-1 text-xs text-muted">
            <span className="breathe size-1.5 rounded-full bg-accent" aria-hidden="true" />
            {site.status} · Web beta first
          </p>
          <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
            Know what to work on.{" "}
            <span className="shimmer">
              Then actually do it.
            </span>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-pretty text-muted">
            {site.tagline} Focusy is a daily planner, focus timer, deadline tracker, and Eisenhower Matrix that
            all work from the same tasks.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <ButtonLink href="/features">See how it works</ButtonLink>
            <ButtonLink href="#launch" variant="ghost">
              Launch status
            </ButtonLink>
          </div>
          <p className="mt-6 text-sm text-muted">Web first. iOS and Android to follow.</p>
        </div>
        <div className="relative flex justify-center lg:justify-end">
          <TodayPreview />
        </div>
      </section>

      {/* Problem */}
      <section className="overflow-x-clip border-y border-line bg-bg-raised/50">
        <div className="reveal mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 md:grid-cols-2">
          <SectionHeading
            eyebrow="Why Focusy"
            title="Your tasks, deadlines and time logs live in different places."
          />
          <div className="space-y-4 text-lg text-muted">
            <p>
              A task list here, deadlines there, time tracking somewhere else, and today&apos;s priorities
              buried in notes or spreadsheets. Every extra system means more copying, more manual math, and
              more doubt about which version is right.
            </p>
            <p>
              Focusy started as a way to replace three error-prone spreadsheets with one connected workflow,
              and to cut the decision fatigue of figuring out what to do next.
            </p>
          </div>
          <MergeStory />
        </div>
      </section>

      {/* Feature index: short links; the spotlights below and /features carry the detail. */}
      <section className="reveal mx-auto max-w-6xl px-4 pb-8 pt-24 sm:px-6">
        <SectionHeading
          eyebrow="One workspace"
          title="From picking a task to finishing it, in one app."
          intro="Everything works on the same task records, so what you plan is what you focus on, and what you focus on is what you see progress for."
          center
        />
        <ul className="stagger mt-10 flex flex-wrap justify-center gap-2">
          {features.map((f, i) => (
            <li key={f.id} style={nth(i)}>
              <Link
                href={`/features#${f.id}`}
                className="lift inline-flex h-11 items-center rounded-full border border-line px-5 text-sm text-text hover:border-line-strong hover:bg-card"
              >
                {f.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Focus spotlight */}
      <section className="mx-auto grid max-w-6xl items-center gap-14 overflow-x-clip px-4 py-16 sm:px-6 md:grid-cols-2">
        <div className="from-left card-surface order-2 rounded-[32px] p-10 md:order-1">
          <FocusRing />
        </div>
        <div className="from-right order-1 md:order-2">
          <Eyebrow>Focus</Eyebrow>
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Start Focus from any task</h2>
          <p className="mt-4 text-lg text-muted">
            Start Focus opens a quiet, circular countdown tied to the task you chose. When you finish, the time
            is added to that task&apos;s work record, and its progress line updates.
          </p>
          <p className="mt-4 text-muted">
            Press play to try it. The timer is designed to stay accurate when you switch apps or lock your phone.
          </p>
        </div>
      </section>

      {/* Deadlines + Matrix */}
      <section className="mx-auto grid max-w-6xl gap-6 overflow-x-clip px-4 py-16 sm:px-6 md:grid-cols-2">
        <div className="from-left card-surface rounded-[32px] p-8">
          <Eyebrow>Deadlines</Eyebrow>
          <h2 className="text-2xl font-semibold tracking-tight">A pace you can keep.</h2>
          <p className="mb-6 mt-3 text-muted">
            Tell Focusy when it&apos;s due and how long it&apos;ll take. It suggests how much to do each day.
          </p>
          <DeadlinePreview />
        </div>
        <div className="from-right card-surface rounded-[32px] p-8">
          <Eyebrow>Eisenhower Matrix</Eyebrow>
          <h2 className="text-2xl font-semibold tracking-tight">See your week differently.</h2>
          <p className="mb-6 mt-3 text-muted">
            Your same tasks, arranged by urgency and importance. Move one and it moves everywhere.
          </p>
          <MatrixPreview />
        </div>
      </section>

      {/* Principles */}
      <section className="reveal mx-auto max-w-6xl px-4 py-24 sm:px-6">
        <SectionHeading eyebrow="Our principle" title="Simple outside. Powerful inside." center />
        <ul className="stagger mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {principles.map((p, i) => (
            <li key={p.title} style={nth(i)} className="lift card-surface rounded-3xl p-6">
              <h3 className="font-semibold">{p.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{p.body}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Launch status */}
      <section id="launch" className="reveal scroll-mt-24 px-4 pb-24 sm:px-6">
        <div className="card-surface relative mx-auto max-w-4xl overflow-hidden rounded-[36px] px-6 py-14 text-center sm:px-12">
          <div
            className="pointer-events-none absolute inset-x-0 -top-24 mx-auto h-48 w-3/4 rounded-full bg-primary/30 blur-3xl"
            aria-hidden="true"
          />
          <Eyebrow>Launch status</Eyebrow>
          <h2 className="relative text-3xl font-semibold tracking-tight sm:text-4xl">
            Web beta first, then iOS and Android
          </h2>
          <p className="relative mx-auto mt-4 max-w-xl text-muted">
            We&apos;re stabilizing the web experience first, then opening a limited beta. iOS and Android apps
            follow once reliability and store requirements are met.
          </p>
          <div className="stagger relative mt-8 flex flex-wrap justify-center gap-3 text-sm text-muted">
            <span style={nth(0)} className="lift inline-flex items-center gap-2 rounded-full border border-accent/40 px-4 py-2 text-text">
              <span className="breathe size-1.5 rounded-full bg-accent" aria-hidden="true" />
              Web · Beta soon
            </span>
            <span style={nth(1)} className="lift rounded-full border border-line px-4 py-2">iOS · Planned</span>
            <span style={nth(2)} className="lift rounded-full border border-line px-4 py-2">Android · Planned</span>
          </div>
        </div>
      </section>
    </>
  );
}
