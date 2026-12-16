import Link from "next/link";

import { Prose } from "@/components/Prose";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta(
  "/about",
  "About Stars Explained",
  "Why Stars Explained exists: accurate birth charts, readings grounded in the real sky, and astrology without fear or hidden charges.",
);

export default function About() {
  return (
    <Prose>
      <h1>About Stars Explained</h1>
      <p className="lead">
        Stars Explained is a free Western astrology site built on two ideas: get the sky right, and talk about it
        kindly.
      </p>
      <h2>What we believe</h2>
      <ul>
        <li><strong>Accuracy is respect.</strong> Your chart should match the sky at your birth. We publish how we calculate and test it against NASA data.</li>
        <li><strong>Show the working.</strong> Our horoscopes name the real transits behind them, with times.</li>
        <li><strong>Astrology is a lens, not a verdict.</strong> We write to help you reflect. We never predict illness, money, legal outcomes or pregnancy, and we never use fear to sell.</li>
        <li><strong>No tricks.</strong> The site is free and paid for by advertising. If we ever offer something paid, the price and terms will sit right next to the button.</li>
      </ul>
      <h2>Who writes the readings</h2>
      <p>
        Our interpretation texts are written with the help of AI from the positions our engine calculates. Before
        anything is published, it is reviewed against our writing rules, and an automatic check confirms that every
        event and time it names comes from our own calculations. We label AI-assisted text.
      </p>
      <p>
        Questions or corrections are welcome on our <Link href="/contact">contact page</Link>.
      </p>
    </Prose>
  );
}
