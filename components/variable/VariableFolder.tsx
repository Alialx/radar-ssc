"use client";

import { ChevronDown } from "lucide-react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ReadinessBadge } from "@/components/ui/ReadinessBadge";
import type { VariableEntry } from "@/lib/explore/variableEntries";
import { CARD_HEIGHT, LIFT, VariableCard, type CardPose } from "./VariableCard";
import { VariableDetailPanel, VariableDetails } from "./VariableDetailPanel";
import { variableColor } from "./variableColors";
import { VariableIcon } from "./variableIcons";

/** Folder geometry in px. The SVGs stretch horizontally only, so text is HTML. */
const FOLDER_HEIGHT = 300;
const FRONT_TOP = 150;
const CARDS_TOP = 44;
/**
 * Room above the folder for a lifted card: exactly how far it rises above the
 * folder top, plus a few px for its tilt. Derived, so the resting gap between
 * the subtitle and the folder stays as small as the lift allows.
 */
const LIFT_ROOM = LIFT - CARDS_TOP + 8;

/**
 * Step 1 — variables as cards in a file folder (≥ 768 px) or a stacked
 * accordion (< 768 px). Both are always rendered; CSS picks one, so there is
 * no hydration flash. Layers: back panel → cards → front panel.
 * `initialId` (from ?variable=) reopens a card when the user comes back.
 */
export function VariableFolder({ entries, initialId }: { entries: VariableEntry[]; initialId?: string }) {
  const reduced = useReducedMotion() ?? false;
  const initial = entries.some((e) => e.id === initialId) ? initialId! : null;
  return (
    <>
      <div className="hidden md:block">
        <DesktopFolder entries={entries} reduced={reduced} initialId={initial} />
      </div>
      <div className="md:hidden">
        <MobileStack entries={entries} reduced={reduced} initialId={initial} />
      </div>
    </>
  );
}

function DesktopFolder({ entries, reduced, initialId }: { entries: VariableEntry[]; reduced: boolean; initialId: string | null }) {
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(initialId);
  const cardRefs = useRef(new Map<string, HTMLButtonElement>());
  const returnFocusTo = useRef<string | null>(null);

  const activeId = selectedId ? null : (hoverId ?? focusId);
  const selected = entries.find((e) => e.id === selectedId);

  const select = (id: string) => {
    setHoverId(null);
    setFocusId(null);
    setSelectedId(id);
  };
  const close = useCallback(() => {
    returnFocusTo.current = selectedId;
    setSelectedId(null);
  }, [selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [selectedId, close]);

  // The card remounts when its panel closes; give it focus back once it exists.
  useEffect(() => {
    if (selectedId || !returnFocusTo.current) return;
    cardRefs.current.get(returnFocusTo.current)?.focus();
    returnFocusTo.current = null;
  }, [selectedId]);

  const poseFor = (id: string): CardPose => (activeId === null ? "rest" : activeId === id ? "lifted" : "nudged");

  return (
    <LayoutGroup>
      <div className="flex flex-col items-center">
        <AnimatePresence>
          {selected && <VariableDetailPanel key={selected.id} entry={selected} id="variable-detail" reduced={reduced} onClose={close} />}
        </AnimatePresence>

        <motion.div
          layout={!reduced}
          initial={false}
          animate={selected ? { scale: reduced ? 1 : 0.94, opacity: 0.55 } : { scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 30 }}
          className={`relative w-full max-w-[880px] ${selected ? "mt-6" : ""}`}
          style={{ paddingTop: selected ? 0 : LIFT_ROOM }}
        >
          <div className="relative" style={{ height: FOLDER_HEIGHT }}>
            <FolderBack />

            <div
              className="absolute inset-x-[4%] grid grid-cols-4 gap-4"
              style={{ top: CARDS_TOP }}
              inert={selected ? true : undefined}
            >
              {entries.map((entry, i) =>
                entry.id === selectedId ? (
                  <div key={entry.id} style={{ height: CARD_HEIGHT }} aria-hidden="true" />
                ) : (
                  <VariableCard
                    key={entry.id}
                    entry={entry}
                    index={i}
                    pose={poseFor(entry.id)}
                    reduced={reduced}
                    panelId="variable-detail"
                    buttonRef={(el) => {
                      if (el) cardRefs.current.set(entry.id, el);
                      else cardRefs.current.delete(entry.id);
                    }}
                    onPose={(on) => {
                      setHoverId((cur) => (on ? entry.id : cur === entry.id ? null : cur));
                    }}
                    onFocusChange={(on) => {
                      setFocusId((cur) => (on ? entry.id : cur === entry.id ? null : cur));
                    }}
                    onSelect={() => select(entry.id)}
                  />
                ),
              )}
            </div>

            <FolderFront />

            {selected && (
              <button
                type="button"
                tabIndex={-1}
                onClick={close}
                aria-label="Put the card back in the folder"
                className="absolute inset-0 z-40 cursor-pointer rounded-[24px]"
              />
            )}
          </div>
        </motion.div>
      </div>
    </LayoutGroup>
  );
}

/** Back panel with the tab on the top-left. */
function FolderBack() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <svg viewBox={`0 0 880 ${FOLDER_HEIGHT}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
        <path
          d="M0 64 Q0 40 24 40 L36 40 Q44 40 48 32 L58 10 Q62 0 74 0 L238 0 Q250 0 254 10 L264 32 Q268 40 276 40 L856 40 Q880 40 880 64 L880 276 Q880 300 856 300 L24 300 Q0 300 0 276 Z"
          className="fill-wash stroke-line-strong"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span className="absolute flex h-10 items-center justify-center text-xs font-medium tracking-wide text-muted" style={{ left: `${(62 / 880) * 100}%`, width: `${(188 / 880) * 100}%`, top: 0 }}>
        Start investigation
      </span>
    </div>
  );
}

/** Front panel: covers the lower part of the cards so only their tops peek out. */
function FolderFront() {
  const height = FOLDER_HEIGHT - FRONT_TOP;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-20" style={{ height }}>
      <svg
        viewBox={`0 0 880 ${height}`}
        preserveAspectRatio="none"
        className="absolute inset-0 size-full overflow-visible drop-shadow-[0_-6px_10px_rgb(16_24_40/0.06)]"
      >
        <path
          d={`M0 20 Q0 0 20 0 L860 0 Q880 0 880 20 L880 ${height - 24} Q880 ${height} 856 ${height} L24 ${height} Q0 ${height} 0 ${height - 24} Z`}
          className="fill-canvas stroke-line-strong"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="absolute inset-x-0 bottom-8 flex flex-col items-center gap-2">
        <span className="h-px w-16 bg-line-strong" />
        <span className="text-sm text-muted">Choose a variable</span>
      </div>
    </div>
  );
}

/** Below 768 px: stacked, lightly tinted cards that expand in place. */
function MobileStack({ entries, reduced, initialId }: { entries: VariableEntry[]; reduced: boolean; initialId: string | null }) {
  const [openId, setOpenId] = useState<string | null>(initialId);
  return (
    <ul className="mx-auto flex max-w-md flex-col gap-3">
      {entries.map((entry) => {
        const open = openId === entry.id;
        const color = variableColor(entry.id);
        const regionId = `variable-stack-${entry.id}`;
        return (
          <li key={entry.id} className="overflow-hidden rounded-[var(--radius-card)] border border-line" style={{ backgroundColor: color.wash }}>
            <button
              type="button"
              aria-expanded={open}
              aria-controls={regionId}
              onClick={() => setOpenId(open ? null : entry.id)}
              className="flex w-full flex-col items-center px-5 py-5 text-center"
            >
              <span className="flex items-center gap-2">
                <span className={`flex size-9 items-center justify-center rounded-xl bg-surface ${color.textClass}`}>
                  <VariableIcon id={entry.id} className="size-5" />
                </span>
                <ReadinessBadge readiness={entry.readiness} />
              </span>
              <span className="mt-2 text-lg font-bold">{entry.label}</span>
              {entry.description && <span className="mt-1 text-sm text-muted">{entry.description}</span>}
              <ChevronDown aria-hidden="true" className={`mt-2 size-4 text-muted transition-transform ${open ? "rotate-180" : ""}`} />
            </button>
            <div id={regionId} role="region" aria-label={`${entry.label} details`} hidden={!open} className="border-t border-line bg-surface">
              {open && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>
                  <VariableDetails entry={entry} reduced={reduced} className="px-5 py-6" />
                </motion.div>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
