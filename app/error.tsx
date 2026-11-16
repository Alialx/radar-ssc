"use client";

import { ComingSoon } from "@/components/layout/ComingSoon";

/** Unexpected failures inside a page: shown as Coming soon, never as an error. */
export default function ErrorPage() {
  return <ComingSoon />;
}
