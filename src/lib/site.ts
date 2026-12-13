import { accountDeletion, privacy, terms } from "@/content/legal";

/**
 * Site-wide settings. Values marked TODO come from placeholders in the
 * Material drafts and must be confirmed before launch.
 */
export const site = {
  name: "Focusy",
  // The Material docs call the product "Unified Focus [VERIFY NAME AVAILABILITY]".
  // The prototype and repo use "Focusy". Change it here if the name changes.
  tagline: "Your tasks, deadlines, and focus time — in one calm workspace.",
  // Title and description used by search results and link previews.
  seoTitle: "Focusy — Task Planner, Deadline Tracker & Focus Timer",
  description:
    "Plan your day, pace your deadlines, and focus on what matters. Focusy combines a daily planner, focus timer, deadline tracker, and Eisenhower Matrix in one calm app.",
  // TODO: set the production URL before launch (used for sitemap + metadata).
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  // TODO: support email is "[ADDRESS]" in Material doc 09. Set it when confirmed.
  supportEmail: null as string | null,
  status: "In development",
} as const;

export const nav = [
  { href: "/features", label: "Features" },
  { href: "/faq", label: "FAQ" },
  { href: "/support", label: "Support" },
] as const;

// Draft legal pages stay reachable by URL (noindex) but are only linked once final.
export const legalNav = [
  { href: "/privacy", label: "Privacy", final: privacy.final },
  { href: "/terms", label: "Terms", final: terms.final },
  { href: "/account-deletion", label: "Account deletion", final: accountDeletion.final },
].filter((l) => l.final);
