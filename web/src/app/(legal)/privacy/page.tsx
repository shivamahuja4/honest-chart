import { Prose } from "@/components/Prose";
import { pageMeta } from "@/lib/meta";
import { SITE } from "@/lib/site";

export const metadata = pageMeta("/privacy", "Privacy policy", "What Stars Explained collects, why, and how to have it deleted.");

export default function Privacy() {
  return (
    <Prose>
      <h1>Privacy policy</h1>
      <p className="lead">Last updated 24 December 2026.</p>

      <h2>Birth details</h2>
      <p>
        To calculate a chart we need a birth date, time and place. We send them to our calculation server inside
        the request itself, never in the web address, so they do not appear in our access logs. We do not store
        them unless you choose to save a chart. A chart you save without an account stays on your own device.
      </p>
      <p>Links you share keep the birth details after the # sign in the address, which browsers do not send to our servers.</p>
      <p>
        To keep the chart tool working for everyone, our server counts how many charts each internet (IP) address
        asks for. The count is kept only in the server&apos;s memory, for at most a day, is never written down and is
        never linked to birth details.
      </p>
      <p>
        If you pick your sign on the home page, we remember it in your browser&apos;s own storage on this device, so
        the home page can open on your horoscope. It is never sent to us. Choose &ldquo;Change sign&rdquo; to forget it.
      </p>
      <p>
        You can save your own chart to &ldquo;My chart&rdquo;, or tick &ldquo;Remember on this device&rdquo; on &ldquo;Your
        transits today&rdquo;. Your birth details are then kept in your browser&apos;s own storage on this device, so those
        pages can show your day each time you visit. They are sent to our calculation server, in the request itself, only
        when your chart and transits are worked out, and are not stored there. Choose &ldquo;Remove my chart from this
        device&rdquo; or &ldquo;Forget my details&rdquo; to delete them. Clearing your browser&apos;s data deletes them too, and some
        browsers do that by themselves after a week or more without a visit. Names you type into the synastry tool never
        leave your browser.
      </p>

      <h2>Analytics</h2>
      <p>
        We measure visits with Vercel Web Analytics and page speed with Vercel Speed Insights. They do not use
        cookies and do not identify you personally.
      </p>

      <h2>Email</h2>
      <p>
        If you sign up for our horoscope emails, we keep your email address, your sign and your time zone to send
        them. You confirm before anything is sent, and every email has a one-click unsubscribe.
      </p>

      <h2>Advertising</h2>
      <p>
        The site is free because it shows ads. When ads are switched on, our ad partner may use cookies, and we
        will ask for your consent first where the law requires it. This policy will name the partner before any
        ads appear.
      </p>

      <h2>Where data is kept</h2>
      <p>Our servers are in the United States. We use service providers for hosting and email, bound by data processing agreements.</p>

      <h2>Your rights</h2>
      <p>
        You can ask us to show, export or delete the data we hold about you at any time by writing to{" "}
        <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>. If you are in the UK or EU, you can also
        complain to your data protection authority.
      </p>

      <h2>Children</h2>
      <p>The site is not meant for children under 13, and we do not knowingly collect their data.</p>
    </Prose>
  );
}
