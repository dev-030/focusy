import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { getDb } from "@/db";
import { getState } from "@/core/tasks";
import { getCurrentUser } from "@/lib/current-user";
import { AppProvider } from "@/components/app/app-context";
import { AppShell } from "@/components/app/shell";

export const metadata: Metadata = {
  title: { default: "Today", template: "%s · Focusy" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0d0b1a",
  viewportFit: "cover",
};

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <Suspense fallback={<AppSkeleton />}>
      <Loaded>{children}</Loaded>
    </Suspense>
  );
}

/** Loads everything the dashboard needs once; screens then work from the client store. */
async function Loaded({ children }: { children: React.ReactNode }) {
  await connection();
  const [user, db] = await Promise.all([getCurrentUser(), getDb()]);
  const state = await getState(db, user);
  return (
    <AppProvider initial={state}>
      <AppShell>{children}</AppShell>
    </AppProvider>
  );
}

function AppSkeleton() {
  return (
    <div className="min-h-dvh md:flex" aria-busy="true" aria-label="Loading Focusy">
      <div className="hidden w-60 shrink-0 border-r border-[var(--border)] md:block lg:w-64" />
      <div className="mx-auto w-full max-w-6xl flex-1 space-y-5 px-4 pt-20 sm:px-6 md:pt-8 lg:px-10">
        <div className="h-10 w-56 animate-pulse rounded-xl bg-white/5" />
        <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
          <div className="h-72 animate-pulse rounded-3xl bg-white/5" />
          <div className="h-72 animate-pulse rounded-3xl bg-white/5" />
        </div>
      </div>
    </div>
  );
}
