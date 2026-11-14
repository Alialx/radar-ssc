/**
 * Orientation labels for the region map (approximate positions, display only).
 * Cities are reference points; Radar does not analyse cities.
 */
export interface MapLabel {
  text: string;
  lat: number;
  lon: number;
  kind: "country" | "sea" | "city";
  /** Smallest zoom at which the label is shown. */
  minZoom: number;
}

export const MAP_LABELS: MapLabel[] = [
  { text: "THAILAND", lat: 7.35, lon: 100.75, kind: "country", minZoom: 0 },
  { text: "INDONESIA", lat: 0.4, lon: 101.6, kind: "country", minZoom: 0 },
  { text: "INDONESIA", lat: 0.2, lon: 114.2, kind: "country", minZoom: 0 },
  { text: "BRUNEI", lat: 4.45, lon: 114.6, kind: "country", minZoom: 6.5 },
  { text: "SINGAPORE", lat: 1.22, lon: 103.85, kind: "country", minZoom: 7 },
  { text: "PHILIPPINES", lat: 9.6, lon: 121.0, kind: "country", minZoom: 0 },
  { text: "South China Sea", lat: 6.6, lon: 108.6, kind: "sea", minZoom: 0 },
  { text: "Strait of Malacca", lat: 3.6, lon: 99.6, kind: "sea", minZoom: 5.5 },
  { text: "Sulu Sea", lat: 7.6, lon: 119.4, kind: "sea", minZoom: 5.5 },
  { text: "Celebes Sea", lat: 3.4, lon: 121.3, kind: "sea", minZoom: 5.5 },
  { text: "Java Sea", lat: -4.6, lon: 110.5, kind: "sea", minZoom: 5.5 },
  { text: "Kuala Lumpur", lat: 3.139, lon: 101.687, kind: "city", minZoom: 5 },
  { text: "Kota Kinabalu", lat: 5.98, lon: 116.074, kind: "city", minZoom: 5 },
  { text: "Kuching", lat: 1.553, lon: 110.359, kind: "city", minZoom: 5 },
  { text: "Johor Bahru", lat: 1.493, lon: 103.741, kind: "city", minZoom: 6 },
  { text: "George Town", lat: 5.414, lon: 100.329, kind: "city", minZoom: 6 },
  { text: "Kuantan", lat: 3.808, lon: 103.326, kind: "city", minZoom: 6 },
  { text: "Kuala Terengganu", lat: 5.33, lon: 103.141, kind: "city", minZoom: 6 },
  { text: "Kota Bharu", lat: 6.125, lon: 102.238, kind: "city", minZoom: 6.5 },
  { text: "Ipoh", lat: 4.598, lon: 101.09, kind: "city", minZoom: 6.5 },
  { text: "Alor Setar", lat: 6.125, lon: 100.368, kind: "city", minZoom: 6.5 },
  { text: "Melaka", lat: 2.19, lon: 102.25, kind: "city", minZoom: 6.5 },
  { text: "Seremban", lat: 2.73, lon: 101.938, kind: "city", minZoom: 7 },
  { text: "Shah Alam", lat: 3.073, lon: 101.519, kind: "city", minZoom: 7.5 },
  { text: "Miri", lat: 4.4, lon: 113.991, kind: "city", minZoom: 6.5 },
  { text: "Sandakan", lat: 5.84, lon: 118.118, kind: "city", minZoom: 6.5 },
  { text: "Kangar", lat: 6.441, lon: 100.199, kind: "city", minZoom: 7.5 },
];
