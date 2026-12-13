import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { PageHeader } from "@/components/ui";
import { publishedFaq } from "@/content/faq";
import { breadcrumbs, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "FAQ",
  description:
    "Answers to common questions about Focusy: adding tasks, The One Thing, how progress is calculated, the Eisenhower Matrix, and supported platforms.",
  path: "/faq",
});

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: publishedFaq.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};

export default function FaqPage() {
  return (
    <>
      <JsonLd data={[faqSchema, breadcrumbs([{ name: "FAQ", path: "/faq" }])]} />
      <PageHeader
        eyebrow="FAQ"
        title="Questions, answered."
        intro="Everything you need to know about planning, focusing, and tracking progress with Focusy."
      />
      <div className="mx-auto max-w-3xl px-4 pb-24 sm:px-6">
        <div className="reveal divide-y divide-line overflow-hidden rounded-3xl border border-line">
          {publishedFaq.map((item) => (
            <details key={item.q} className="group px-6 py-5 transition-colors hover:bg-card/50 open:bg-card/40">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left font-medium [&::-webkit-details-marker]:hidden">
                {item.q}
                <span
                  className="grid size-7 shrink-0 place-items-center rounded-full border border-line text-muted transition-[transform,background-color,color,border-color] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:scale-110 group-open:rotate-45 group-open:border-primary group-open:bg-primary group-open:text-white"
                  aria-hidden="true"
                >
                  +
                </span>
              </summary>
              <p className="mt-3 leading-relaxed text-muted motion-safe:animate-[reveal_0.35s_cubic-bezier(0.2,0.8,0.2,1)]">{item.a}</p>
            </details>
          ))}
        </div>
        <p className="mt-10 text-center text-muted">
          Still have a question?{" "}
          <Link href="/support" className="text-accent underline-offset-4 hover:underline">
            Contact support
          </Link>
          .
        </p>
      </div>
    </>
  );
}
