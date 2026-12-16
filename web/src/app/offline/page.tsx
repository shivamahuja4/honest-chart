import type { Metadata } from "next";

// Shown by the service worker when a page can't load because the device is offline.
// Not a content page: kept out of the sitemap and out of search results.
export const metadata: Metadata = {
  title: "You're offline",
  robots: { index: false, follow: false },
};

export default function Offline() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center">
      <h1 className="font-display text-3xl font-semibold">You&apos;re offline</h1>
      <p className="mt-3 text-muted">
        Stars Explained needs a connection to calculate charts and today&apos;s sky. Check your connection and try again.
      </p>
      {/* A full page load on purpose: client navigation would reuse the offline shell. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="mt-6 inline-flex min-h-11 items-center rounded-full bg-accent px-5 font-medium text-accent-text">
        Try again
      </a>
    </div>
  );
}
