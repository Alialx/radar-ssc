/**
 * One Fluent Emoji (Flat, MIT; public/emoji/) per state or federal territory,
 * shared by the landing page and the region step so a state always looks the same.
 */
export const STATE_EMOJI: Record<string, string> = {
  sarawak: "parrot",
  pahang: "herb",
  terengganu: "turtle",
  selangor: "cityscape",
  kelantan: "kite",
  sabah: "mountain",
  johor: "bridge-at-night",
  penang: "steaming-bowl",
  kedah: "sheaf-of-rice",
  perak: "pick",
  perlis: "mango",
  "negeri-sembilan": "water-buffalo",
  melaka: "sailboat",
  "kuala-lumpur": "office-building",
  labuan: "anchor",
  putrajaya: "mosque",
};

export function stateEmojiSrc(regionId: string): string {
  return `/emoji/${STATE_EMOJI[regionId] ?? "herb"}.svg`;
}
