"use client";

import { motion } from "motion/react";
import type { Ref } from "react";
import { ReadinessBadge } from "@/components/ui/ReadinessBadge";
import type { VariableEntry } from "@/lib/explore/variableEntries";
import { variableColor } from "./variableColors";
import { VariableIcon } from "./variableIcons";

export const CARD_HEIGHT = 240;
/** How far a hovered card slides out of the folder (half its height). */
export const LIFT = Math.round(CARD_HEIGHT * 0.5);
const NUDGE = 6;
/** Resting stagger inside the folder: small offsets and tilts, alternating. */
const REST = [
  { y: 10, rotate: -1.5 },
  { y: 0, rotate: 1 },
  { y: 12, rotate: -0.75 },
  { y: 4, rotate: 1.5 },
];
const SPRING = { type: "spring", stiffness: 380, damping: 26, mass: 0.8 } as const;
const COLOUR = { duration: 0.2, ease: "easeOut" } as const;

export type CardPose = "rest" | "lifted" | "nudged";

/**
 * A variable card inside the folder. The front is minimal (icon, name, badge,
 * one line); the line only shows once the card is lifted out. Hover and
 * keyboard focus both lift it; Ready cards fill with their variable colour
 * and white text, Coming soon cards with a light tint and black text.
 */
export function VariableCard({
  entry,
  index,
  pose,
  reduced,
  panelId,
  buttonRef,
  onPose,
  onFocusChange,
  onSelect,
}: {
  entry: VariableEntry;
  index: number;
  pose: CardPose;
  reduced: boolean;
  panelId: string;
  buttonRef: Ref<HTMLButtonElement>;
  /** Pointer hover in or out. */
  onPose: (lifted: boolean) => void;
  /** Keyboard focus in or out (same state as hover). */
  onFocusChange: (focused: boolean) => void;
  onSelect: () => void;
}) {
  const color = variableColor(entry.id);
  const rest = REST[index % REST.length];
  const lifted = pose === "lifted";
  const solid = entry.selectable;

  const motionTarget = reduced
    ? { y: rest.y, rotate: rest.rotate }
    : {
        y: lifted ? -LIFT : rest.y + (pose === "nudged" ? NUDGE : 0),
        rotate: lifted ? (index % 2 === 0 ? -2.5 : 2.5) : rest.rotate,
      };

  return (
    <motion.button
      ref={buttonRef}
      type="button"
      layoutId={reduced ? undefined : `variable-${entry.id}`}
      aria-expanded={false}
      aria-controls={panelId}
      aria-describedby={`${entry.id}-card-desc`}
      onHoverStart={() => onPose(true)}
      onHoverEnd={() => onPose(false)}
      onFocus={() => onFocusChange(true)}
      onBlur={() => onFocusChange(false)}
      onClick={onSelect}
      initial={false}
      animate={{
        ...motionTarget,
        backgroundColor: lifted ? (solid ? color.fill : color.tint) : "#FFFFFF",
        color: lifted && solid ? "#FFFFFF" : "#000000",
      }}
      transition={{ y: SPRING, rotate: SPRING, backgroundColor: COLOUR, color: COLOUR }}
      style={{ height: CARD_HEIGHT, borderRadius: 16, zIndex: lifted ? 10 : 1 }}
      className="relative flex w-full flex-col items-center border border-line px-3 pt-4 text-center outline-offset-4"
    >
      {/* Shadow on its own layer so only opacity animates. */}
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[16px] shadow-[0_18px_40px_-12px_rgb(16_24_40/0.35)]"
        initial={false}
        animate={{ opacity: lifted ? 1 : 0 }}
        transition={COLOUR}
      />
      <span className="relative flex items-center justify-center gap-2">
        <span
          className={`flex size-9 items-center justify-center rounded-xl transition-colors ${
            lifted && solid ? "bg-white/15" : lifted ? "bg-white/70" : "bg-wash"
          } ${lifted ? "" : color.textClass}`}
        >
          <VariableIcon id={entry.id} className="size-5" />
        </span>
        <ReadinessBadge readiness={entry.readiness} />
      </span>
      <span className="relative mt-2 text-base font-bold leading-tight">{entry.label}</span>
      <span
        id={`${entry.id}-card-desc`}
        className={`relative mt-2 text-xs leading-snug transition-opacity ${lifted ? "opacity-95" : "text-muted opacity-0"}`}
      >
        {entry.description}
      </span>
    </motion.button>
  );
}
