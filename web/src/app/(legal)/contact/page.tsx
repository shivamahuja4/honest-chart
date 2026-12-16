import { Prose } from "@/components/Prose";
import { pageMeta } from "@/lib/meta";
import { SITE } from "@/lib/site";

export const metadata = pageMeta("/contact", "Contact", "How to reach Stars Explained with questions, corrections or privacy requests.");

export default function Contact() {
  return (
    <Prose>
      <h1>Contact</h1>
      <p className="lead">We read every message.</p>
      <p>
        Email us at <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a> for questions, corrections to a
        calculation, or privacy requests such as deleting your data.
      </p>
      <p>
        Found a calculation you think is wrong? Tell us the birth date, time and place and the other site you
        compared with. Different house systems are the most common cause, so please mention which one it used.
      </p>
    </Prose>
  );
}
