import { Inter_Tight } from "next/font/google";
import { DiscoverHero } from "@/components/discover/DiscoverHero";
import { RadarAgentSection } from "@/components/discover/RadarAgentSection";
import { discoverOptions } from "@/lib/discover/options";

/** Landing headline face only; the rest of Radar uses DM Sans (CLAUDE.md section 5). */
const interTight = Inter_Tight({ variable: "--font-inter-tight", subsets: ["latin"], weight: ["800"] });

/** Screen 1 — Discover, then the Radar Agent introduction. Headline words, chips and states come from the catalogue. */
export default function DiscoverPage() {
  const { variables, states } = discoverOptions();
  return (
    <section className={`${interTight.variable} -mx-4 -mb-16 -mt-6 overflow-x-clip sm:-mx-6 lg:-mx-10 lg:-mt-10`}>
      <DiscoverHero variables={variables} states={states} />
      <RadarAgentSection />
    </section>
  );
}
