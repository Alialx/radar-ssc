"use client";

/**
 * State combobox: Radix Popover (positioning, focus, Escape, outside click)
 * + cmdk (search, arrow keys, Enter, type-to-filter). Groups: Ready, then
 * Limited coverage (both selectable), then Coming soon (visible, disabled),
 * each split into Peninsular and Borneo. Moving through rows highlights the
 * state on the map.
 */
import * as Popover from "@radix-ui/react-popover";
import { Command } from "cmdk";
import { Check, ChevronDown, Search } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { ReadinessBadge } from "@/components/ui/ReadinessBadge";
import type { Readiness } from "@/lib/evidence/schema";
import type { Landmass, RegionEntry } from "@/lib/explore/regionEntries";

const GROUPS: { readiness: Readiness; heading: string }[] = [
  { readiness: "ready", heading: "Ready" },
  { readiness: "limited", heading: "Limited coverage" },
  { readiness: "coming_soon", heading: "Coming soon" },
];
const AREAS: { id: Landmass; label: string }[] = [
  { id: "peninsular", label: "Peninsular" },
  { id: "borneo", label: "Borneo" },
];

export function RegionDropdown({
  regions,
  selectedId,
  onSelect,
  onHighlight,
  triggerRef,
}: {
  regions: RegionEntry[];
  selectedId?: string;
  onSelect: (id: string) => void;
  /** Row under the pointer or keyboard, or null when the list closes. */
  onHighlight: (id: string | null) => void;
  triggerRef?: (el: HTMLButtonElement | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = regions.find((r) => r.id === selectedId);
  const byName = new Map(regions.map((r) => [r.name, r]));

  const setOpenAndReset = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setQuery("");
      onHighlight(null);
    }
  };

  // Suggested state first, then alphabetical.
  const sorted = [...regions].sort((a, b) => Number(b.suggested) - Number(a.suggested) || a.name.localeCompare(b.name));

  return (
    <Popover.Root open={open} onOpenChange={setOpenAndReset}>
      <Popover.Trigger asChild>
        <button
          ref={triggerRef}
          type="button"
          aria-label={selected ? `State: ${selected.name}. Change state` : "Choose a state"}
          className="flex h-14 w-full items-center gap-3 rounded-full border border-line-strong bg-surface pl-5 pr-4 text-left shadow-[var(--shadow-card)] transition-colors hover:border-ink/40 data-[state=open]:border-ink/60"
        >
          {selected ? (
            <>
              <Image src={selected.emojiSrc} alt="" width={24} height={24} unoptimized className="size-6" />
              <span className="min-w-0 flex-1 truncate text-base font-medium">{selected.name}</span>
              <ReadinessBadge readiness={selected.readiness} />
            </>
          ) : (
            <span className="flex-1 text-base text-muted">Choose a state</span>
          )}
          <ChevronDown aria-hidden="true" className={`size-4 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="center"
          sideOffset={8}
          collisionPadding={16}
          className="radar-popover z-50 w-[var(--radix-popover-trigger-width)] min-w-72 overflow-hidden rounded-3xl border border-line bg-surface shadow-xl"
        >
          <Command
            label="Malaysian states"
            loop
            onValueChange={(name) => onHighlight(byName.get(name)?.id ?? null)}
            filter={(value, search, keywords) => {
              const text = `${value} ${(keywords ?? []).join(" ")}`.toLowerCase();
              return text.includes(search.trim().toLowerCase()) ? 1 : 0;
            }}
          >
            <div className="flex items-center gap-2 border-b border-line px-4">
              <Search aria-hidden="true" className="size-4 text-muted" />
              <Command.Input
                value={query}
                onValueChange={setQuery}
                placeholder="Search states and territories"
                className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-subtle"
              />
            </div>
            <Command.List className="max-h-[min(24rem,60vh)] overflow-y-auto overscroll-contain p-2">
              <Command.Empty className="px-3 py-6 text-center text-sm text-muted">No state matches “{query}”.</Command.Empty>
              {GROUPS.map((group) => {
                const members = sorted.filter((r) => r.readiness === group.readiness);
                if (members.length === 0) return null;
                return (
                  <Command.Group
                    key={group.readiness}
                    heading={group.heading}
                    className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.12em] [&_[cmdk-group-heading]]:text-muted"
                  >
                    {members
                      .filter((r) => r.suggested)
                      .map((r) => (
                        <Row
                          key={r.id}
                          region={r}
                          selected={r.id === selectedId}
                          onSelect={() => {
                            onSelect(r.id);
                            setOpenAndReset(false);
                          }}
                        />
                      ))}
                    {AREAS.map((area) => {
                      const rows = members.filter((r) => r.landmass === area.id && !r.suggested);
                      if (rows.length === 0) return null;
                      return (
                        <div key={area.id} role="presentation">
                          {/* Area subheadings only while browsing; a search can empty an area. */}
                          {!query.trim() && (
                            <p aria-hidden="true" className="px-3 pb-0.5 pt-1 text-[11px] text-muted">
                              {area.label}
                            </p>
                          )}
                          {rows.map((r) => (
                            <Row
                              key={r.id}
                              region={r}
                              selected={r.id === selectedId}
                              onSelect={() => {
                                onSelect(r.id);
                                setOpenAndReset(false);
                              }}
                            />
                          ))}
                        </div>
                      );
                    })}
                  </Command.Group>
                );
              })}
            </Command.List>
            <p className="border-t border-line px-4 py-3 text-xs text-muted">
              Cities cover too few satellite grid cells for a reliable trend, so we use states.
            </p>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function Row({ region, selected, onSelect }: { region: RegionEntry; selected: boolean; onSelect: () => void }) {
  const disabled = !region.selectable;
  return (
    <Command.Item
      value={region.name}
      keywords={[region.subtitle ?? "", region.landmass]}
      disabled={disabled}
      onSelect={onSelect}
      className="group flex cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 text-sm data-[disabled=true]:cursor-not-allowed data-[selected=true]:bg-wash data-[disabled=true]:opacity-60"
    >
      <Image src={region.emojiSrc} alt="" width={24} height={24} unoptimized className={`size-6 shrink-0 ${disabled ? "grayscale" : ""}`} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate font-medium text-ink">{region.name}</span>
          {region.suggested && <span className="rounded-full bg-ink px-2 py-0.5 text-[10px] font-medium text-white">Suggested</span>}
        </span>
        <span className="block truncate text-xs text-muted">{region.subtitle}</span>
        {region.reason && region.readiness !== "ready" && (
          <span className="hidden text-xs text-muted group-hover:block group-data-[selected=true]:block">{region.reason}</span>
        )}
      </span>
      {selected ? <Check aria-label="Selected" className="size-4 shrink-0 text-ink" /> : <ReadinessBadge readiness={region.readiness} />}
    </Command.Item>
  );
}
