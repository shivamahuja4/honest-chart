import Link from "next/link";

import { Breadcrumbs } from "@/components/Breadcrumbs";
import { LIFE_PATH_NUMBERS, getTexts } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta(
  "/life-path-number",
  "Life path numbers 1 to 9, 11, 22 and 33 explained",
  "What each life path number means in numerology, from 1 to 9 and the master numbers 11, 22 and 33, with a free calculator that shows its working.",
);

export default async function LifePathHub() {
  const texts = await getTexts("life-path");
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Breadcrumbs trail={[{ href: "/life-path-number", label: "Life path numbers" }]} />
      <h1 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">Life path numbers</h1>
      <p className="mt-3 text-lg text-muted">
        In numerology, your life path number comes from your birth date. It is read as a theme you grow into, not a fixed
        fate. Don&apos;t know yours? <Link href="/calculators/life-path-number" className="text-accent underline">Work it out in a few seconds</Link>.
      </p>
      <ul className="mt-8 grid grid-cols-3 gap-3 sm:grid-cols-4">
        {LIFE_PATH_NUMBERS.map((n) => (
          <li key={n}>
            {texts[n] ? (
              <Link href={`/life-path-number/${n}`} className="flex min-h-16 flex-col items-center justify-center rounded-2xl border border-border bg-surface p-3 hover:bg-surface-2">
                <span className="font-display text-2xl font-semibold">{n}</span>
                <span className="text-sm text-muted">{["11", "22", "33"].includes(n) ? "Master number" : "Read more"}</span>
              </Link>
            ) : (
              <span className="flex min-h-16 flex-col items-center justify-center rounded-2xl border border-border p-3 text-muted">
                <span className="font-display text-2xl font-semibold">{n}</span>
                <span className="text-sm">Coming soon</span>
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
