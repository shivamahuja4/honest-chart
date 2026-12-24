import Link from "next/link";

import { Breadcrumbs } from "@/components/Breadcrumbs";
import { CopyCode } from "@/components/CopyCode";
import { pageMeta } from "@/lib/meta";
import { SITE, absoluteUrl } from "@/lib/site";

export const metadata = pageMeta(
  "/moon/widget",
  "Free Moon phase widget for your website",
  "Add today's Moon phase to your website or blog for free: phase, % lit, Moon sign and the next full or new Moon, updated daily. Copy one snippet, no sign-up.",
);

// The credit link is our plain name with rel="nofollow", and keeping it is optional: Google's spam policies count
// keyword links spread through widgets, and links required by terms, as link spam. The widget is for visitors.
const CODE = `<iframe src="${absoluteUrl("/embed/moon")}" width="320" height="190" style="border:0;max-width:100%" title="Moon phase today" loading="lazy"></iframe>
<p style="font:13px sans-serif;margin:4px 0 0">Moon phase by <a href="${absoluteUrl("/moon")}" rel="nofollow">${SITE.name}</a></p>`;

export default function MoonWidgetPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Breadcrumbs trail={[{ href: "/moon", label: "Moon phase today" }, { href: "/moon/widget", label: "Widget" }]} />
      <h1 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">Free Moon phase widget</h1>
      <p className="mt-3 text-lg text-muted">
        Show today&apos;s Moon on your own site: the phase, how much is lit, the Moon&apos;s sign and the next full or new Moon.
        It updates every day by itself, matches your visitors&apos; light or dark setting, and has no ads, cookies or tracking.
      </p>
      <section aria-labelledby="prev-h" className="mt-8">
        <h2 id="prev-h" className="font-display text-xl font-semibold">Preview</h2>
        <iframe src="/embed/moon" width="320" height="190" title="Moon phase widget preview" className="mt-3 max-w-full rounded-2xl border-0" loading="lazy" />
      </section>
      <section aria-labelledby="code-h" className="mt-8">
        <h2 id="code-h" className="font-display text-xl font-semibold">Copy this code</h2>
        <p className="mt-2 text-[0.9375rem]">Paste it into an HTML block on your page (WordPress: Custom HTML block; Squarespace: Code block; Wix: Embed code).</p>
        <CopyCode code={CODE} />
        <p className="mt-3 text-sm text-muted">Free for any site. The credit line under the widget is optional, and we appreciate it if you keep it.</p>
      </section>
      <p className="mt-8 text-[0.9375rem]">
        The phase and times come from our own calculations (Swiss Ephemeris, US Eastern time). See the full{" "}
        <Link href="/moon/calendar" className="text-accent underline">Moon calendar</Link>.
      </p>
    </div>
  );
}
