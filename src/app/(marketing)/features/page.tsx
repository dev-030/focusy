import { JsonLd } from "@/components/json-ld";
import { ButtonLink, PageHeader, ProgressLine } from "@/components/ui";
import { DeadlinePreview, FocusRing, MatrixPreview, TodayPreview } from "@/components/visuals";
import { features } from "@/content/features";
import { breadcrumbs, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Features: Focus Timer, Deadline Planner & Eisenhower Matrix",
  description:
    "Explore Focusy's daily planner, One Thing priority, circular focus timer, deadline pacing, Eisenhower Matrix, and work logging, all built on one set of tasks.",
  path: "/features",
});

const visuals: Record<string, React.ReactNode> = {
  today: (
    <div className="flex justify-center">
      <TodayPreview />
    </div>
  ),
  "one-thing": (
    <div className="rounded-3xl border border-accent/30 bg-accent-soft p-6">
      <p className="text-sm font-semibold text-accent">The One Thing</p>
      <p className="mt-2 text-lg font-medium">Finish research report draft</p>
      <p className="mt-1 text-sm text-muted">Linked to: Research report · due Friday</p>
      <div className="mt-4">
        <ProgressLine value={62} label="Research report progress" />
      </div>
    </div>
  ),
  focus: <FocusRing />,
  deadlines: <DeadlinePreview />,
  matrix: <MatrixPreview />,
  "log-work": (
    <div className="rounded-3xl border border-line bg-bg-raised p-6">
      <p className="text-sm font-medium">Log work · Client proposal</p>
      <div className="mt-4 grid grid-cols-2 gap-3 text-sm" aria-hidden="true">
        <div className="rounded-xl border border-line px-3 py-2">
          <p className="text-[11px] text-muted">Time spent</p>
          <p>1h 15m</p>
        </div>
        <div className="rounded-xl border border-line px-3 py-2">
          <p className="text-[11px] text-muted">When</p>
          <p>Today</p>
        </div>
      </div>
      <div className="mt-4">
        <ProgressLine value={75} label="Client proposal progress after logging" />
      </div>
    </div>
  ),
};

export default function FeaturesPage() {
  return (
    <>
      <JsonLd data={breadcrumbs([{ name: "Features", path: "/features" }])} />
      <PageHeader
        eyebrow="Features"
        title="Six views, one set of tasks"
        intro="Each view is a different lens on the same tasks. Enter something once and it stays consistent across Today, Deadlines, Focus, and the Matrix."
      />

      <div className="mx-auto max-w-6xl space-y-6 px-4 pb-24 sm:px-6">
        {features.map((f, i) => (
          <section
            key={f.id}
            id={f.id}
            aria-labelledby={`${f.id}-title`}
            className="reveal card-surface grid scroll-mt-24 items-center gap-10 rounded-[32px] p-8 sm:p-12 md:grid-cols-2"
          >
            <div className={i % 2 ? "md:order-2" : undefined}>
              <p className="text-sm font-semibold text-accent">{f.keyword}</p>
              <h2 id={`${f.id}-title`} className="mt-2 text-3xl font-semibold tracking-tight">
                {f.name}
              </h2>
              <p className="mt-3 text-lg font-medium text-text">{f.summary}</p>
              <p className="mt-3 text-lg leading-relaxed text-muted">{f.body}</p>
            </div>
            <div className={i % 2 ? "md:order-1" : undefined}>{visuals[f.id]}</div>
          </section>
        ))}

        <div className="pt-10 text-center">
          <ButtonLink href="/#launch" variant="ghost">Launch status</ButtonLink>
        </div>
      </div>
    </>
  );
}
