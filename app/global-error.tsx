"use client";

import { ComingSoon } from "@/components/layout/ComingSoon";
import "./globals.css";

/** Failures in the root layout itself. Replaces the whole document, so it renders its own html and body. */
export default function GlobalError() {
  return (
    <html lang="en">
      <body className="px-4">
        <ComingSoon />
      </body>
    </html>
  );
}
