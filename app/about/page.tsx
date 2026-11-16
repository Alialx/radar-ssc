import type { Metadata } from "next";
import { Inter_Tight } from "next/font/google";
import Link from "next/link";
import { InfoPage, InfoSection } from "@/components/layout/InfoPage";

export const metadata: Metadata = { title: "About Radar" };

const interTight = Inter_Tight({ variable: "--font-inter-tight", subsets: ["latin"], weight: ["800"] });

const STEPS = [
  { title: "Pick a variable", body: "Monthly rainfall or haze, both from NASA satellites." },
  { title: "Pick a state", body: "Choose one of Malaysia's 16 states and territories on the map." },
  { title: "Pick a period", body: "Slide over the record. Radar checks it is long enough to test." },
  { title: "Read the evidence", body: "See the trend, whether it is significant, and a plain summary." },
];

/** What Radar is and how to use it. */
export default function AboutPage() {
  return (
    <div className={interTight.variable}>
      <InfoPage
        eyebrow="About"
        title={
          <>
            See what the <span className="text-var-rain">evidence</span> shows
          </>
        }
        intro="Radar is a map-led tool for exploring Earth science trends in Malaysia, built on NASA data. No sign-in needed."
      >
        <InfoSection title="How to use it">
          <ol className="grid gap-3 sm:grid-cols-2">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
                <span className="mx-auto flex size-7 items-center justify-center rounded-full bg-ink font-mono text-xs text-white">{i + 1}</span>
                <p className="mt-3 font-medium">{s.title}</p>
                <p className="mt-1 text-sm text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </InfoSection>

        <InfoSection title="What makes it trustworthy">
          <p>
            The numbers come from tested code, never from the AI. The agent only explains results in plain words. Every chart cites its source, and
            Radar never claims what caused a change.
          </p>
        </InfoSection>

        <InfoSection title="Who it is for">
          <p>Students, educators and curious people who want to ask a real question of real data.</p>
        </InfoSection>

        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/explore" className="rounded-full bg-ink px-6 py-3 text-sm font-medium text-white transition-transform hover:-translate-y-0.5">
            Start exploring
          </Link>
          <Link href="/methods" className="rounded-full border border-line-strong px-6 py-3 text-sm font-medium hover:bg-wash">
            Read the methods
          </Link>
        </div>
      </InfoPage>
    </div>
  );
}
