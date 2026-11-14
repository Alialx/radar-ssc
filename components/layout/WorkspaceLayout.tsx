import type { ReactNode } from "react";
import { MapDrawer } from "./MapDrawer";

/**
 * Responsive workspace shell: main column (chart/list) plus the geographic
 * context sidebar. Desktop: sidebar on the right. Mobile: stacked, with the
 * sidebar in a collapsible drawer above the main content.
 */
export function WorkspaceLayout({
  children,
  sidebar,
  sidebarLabel = "Geographic context",
}: {
  children: ReactNode;
  sidebar: ReactNode;
  sidebarLabel?: string;
}) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,30rem)] lg:items-start">
      <div className="order-2 min-w-0 space-y-6 lg:order-1">{children}</div>
      <aside aria-label={sidebarLabel} className="order-1 lg:sticky lg:top-24 lg:order-2">
        <MapDrawer label={sidebarLabel}>{sidebar}</MapDrawer>
      </aside>
    </div>
  );
}
