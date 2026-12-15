import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center">
      <h1 className="font-display text-3xl font-semibold">This page isn&apos;t in our sky</h1>
      <p className="mt-3 text-muted">The address may be mistyped, or the page may have moved.</p>
      <Link href="/" className="mt-6 inline-flex min-h-11 items-center rounded-full bg-accent px-5 font-medium text-accent-text">
        Go to the home page
      </Link>
    </div>
  );
}
