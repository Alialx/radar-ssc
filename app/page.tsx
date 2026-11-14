import { Inter_Tight } from "next/font/google";
import { DiscoverHero } from "@/components/discover/DiscoverHero";
import { discoverOptions } from "@/lib/discover/options";

/** Landing headline face only; the rest of Radar uses DM Sans (CLAUDE.md section 5). */
const interTight = Inter_Tight({ variable: "--font-inter-tight", subsets: ["latin"], weight: ["800"] });

/** Screen 1 — Discover. Headline words, chips and states come from the catalogue. */
export default function DiscoverPage() {
  const { variables, states } = discoverOptions();
  return (
    <section className={`${interTight.variable} mx-auto flex min-h-[calc(100dvh-10rem)] max-w-6xl flex-col items-center justify-center py-12 sm:py-20`}>
      <DiscoverHero variables={variables} states={states} />
    </section>
  );
}
