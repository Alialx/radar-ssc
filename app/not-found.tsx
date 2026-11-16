import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/ComingSoon";

export const metadata: Metadata = { title: "Coming soon" };

/** Unknown URLs, and variable / state / period combinations Radar has no verified data for. */
export default function NotFound() {
  return <ComingSoon />;
}
