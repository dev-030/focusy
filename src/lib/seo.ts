import type { Metadata } from "next";
import { site } from "@/lib/site";

/**
 * Per-page metadata with a canonical URL, Open Graph, and Twitter card.
 * Next.js replaces (not merges) `openGraph` and `twitter` objects per page,
 * so every page builds them here to keep them complete.
 * The share image comes from `app/opengraph-image.tsx` automatically.
 */
export function pageMetadata({
  title,
  description,
  path,
  noindex = false,
}: {
  title: string;
  description: string;
  path: string;
  noindex?: boolean;
}): Metadata {
  const fullTitle = path === "/" ? title : `${title} · ${site.name}`;
  // Page-level openGraph replaces the root one, so the share image is set here too.
  const images = [{ url: "/opengraph-image", width: 1200, height: 630, alt: `${site.name} — ${site.tagline}` }];
  return {
    title: path === "/" ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: site.name,
      locale: "en_US",
      url: path,
      title: fullTitle,
      description,
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images,
    },
    robots: noindex ? { index: false, follow: true } : undefined,
  };
}

/** Serializes JSON-LD safely (escapes "<" so it can't break out of the script tag). */
export function jsonLd(data: object) {
  return { __html: JSON.stringify(data).replace(/</g, "\\u003c") };
}

export const organizationId = `${site.url}/#organization`;
export const websiteId = `${site.url}/#website`;

export function breadcrumbs(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Home", path: "/" }, ...items].map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: `${site.url}${item.path === "/" ? "" : item.path}`,
    })),
  };
}
