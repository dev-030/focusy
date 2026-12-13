"use client";

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="mx-auto max-w-lg py-16 text-center">
      <h1 className="text-2xl font-semibold">Couldn&apos;t load your dashboard</h1>
      <p className="mt-3 text-muted">
        {error.message.includes("Authentication is not set up")
          ? "Sign-in isn't built yet, so the dashboard is turned off in production builds."
          : "Something went wrong while loading your tasks. Your saved work is not affected."}
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 h-11 rounded-full bg-primary px-6 text-sm font-medium text-white"
      >
        Try again
      </button>
    </div>
  );
}
