import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import type { LegalDoc } from "@/content/legal";
import { pageMetadata } from "@/lib/seo";

/** Draft legal pages stay out of search results until marked final. */
export function legalMetadata(doc: LegalDoc, path: string): Metadata {
  return pageMetadata({ title: doc.title, description: doc.intro, path, noindex: !doc.final });
}

export function LegalPage({ doc }: { doc: LegalDoc }) {
  return (
    <>
      <PageHeader eyebrow="Legal" title={doc.title} intro={doc.intro} />
      <div className="mx-auto max-w-3xl px-4 pb-24 sm:px-6">
        {!doc.final && (
          <div
            role="note"
            className="mb-10 rounded-2xl border border-upcoming/40 bg-upcoming/10 px-5 py-4 text-sm"
          >
            <p className="font-semibold text-upcoming">Draft — not yet in effect</p>
            <p className="mt-1 text-muted">
              This page is being finalized and reviewed before launch. Items in brackets are still to be
              confirmed.
            </p>
          </div>
        )}
        <p className="mb-8 text-sm text-muted">Effective date: {doc.effectiveDate}</p>
        <ol className="space-y-8">
          {doc.sections.map((s, i) => (
            <li key={s.heading}>
              <h2 className="text-lg font-semibold">
                {i + 1}. {s.heading}
              </h2>
              <p className="mt-2 leading-relaxed text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}
