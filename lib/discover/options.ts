/**
 * Landing-page options, joined with the catalogue so readiness and words never
 * drift from the data (CLAUDE.md screen 1). Server-side; the result is plain
 * data passed to the client hero.
 */
import { catalogue, getRegion, isSelectable, readinessFor, variableStatus } from "@/lib/catalogue";

export interface DiscoverVariable {
  id: string;
  word: string;
  chipLabel: string;
  /** Tailwind text-colour class for the headline word (tokens in globals.css). */
  colorClass: string;
  ready: boolean;
  /** Where "Explore a region" goes while this variable is active. */
  href: string;
}

export interface DiscoverState {
  id: string;
  name: string;
  emojiSrc: string;
  ready: boolean;
}

/** Literal class names so Tailwind generates them. */
const COLOR_CLASS: Record<string, string> = {
  precipitation: "text-var-rain",
  haze: "text-var-haze",
  "soil-moisture": "text-var-moisture",
  "air-temperature": "text-var-heat",
};

/** Featured states and their Fluent Emoji (MIT, public/emoji/). */
export const FEATURED_STATES: { id: string; emoji: string }[] = [
  { id: "sarawak", emoji: "parrot" }, // suggested region: first everywhere
  { id: "pahang", emoji: "herb" },
  { id: "terengganu", emoji: "turtle" },
  { id: "selangor", emoji: "cityscape" },
  { id: "kelantan", emoji: "kite" },
  { id: "sabah", emoji: "mountain" },
  { id: "johor", emoji: "bridge-at-night" },
  { id: "penang", emoji: "steaming-bowl" },
];

export function discoverOptions(): { variables: DiscoverVariable[]; states: DiscoverState[] } {
  const variables = catalogue.variables.map((v) => {
    const ready = isSelectable(variableStatus(v).readiness);
    return {
      id: v.id,
      word: v.taglineWord,
      chipLabel: v.shortLabel ?? v.label,
      colorClass: COLOR_CLASS[v.id] ?? "text-ink",
      ready,
      href: ready ? `/explore/${v.id}` : "/explore",
    };
  });
  const states = FEATURED_STATES.map(({ id, emoji }) => {
    const region = getRegion(id);
    if (!region) throw new Error(`Featured state "${id}" is not in the catalogue`);
    return {
      id,
      name: region.name,
      emojiSrc: `/emoji/${emoji}.svg`,
      ready: catalogue.variables.some((v) => isSelectable(readinessFor(id, v.id).readiness)),
    };
  });
  return { variables, states };
}
