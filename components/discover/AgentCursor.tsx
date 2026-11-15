"use client";

import { AnimatePresence, motion, useAnimate, useSpring } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useState, type ReactNode, type RefObject } from "react";
import { targetKey, type Aim } from "@/lib/discover/cycle";

const SPRING = { stiffness: 110, damping: 17, mass: 0.9 };

/**
 * Decorative "Radar agent" pointer. Glides on springs to whatever the cycle is
 * about to change, "clicks" on arrival, bobs while idle. aria-hidden,
 * pointer-events none, hidden below 640 px, static under reduced motion.
 * Coordinates are relative to `containerRef`. `children` (e.g. question chips
 * or an answer bubble) sit under the tooltip and are the only part that takes
 * pointer input; they must also be offered elsewhere for keyboard users.
 */
export function AgentCursor({
  aim,
  clicks,
  reduced,
  containerRef,
  targets,
  children,
}: {
  aim: Aim;
  clicks: number;
  reduced: boolean;
  containerRef: RefObject<HTMLElement | null>;
  targets: RefObject<Map<string, Element>>;
  children?: ReactNode;
}) {
  const x = useSpring(0, SPRING);
  const y = useSpring(0, SPRING);
  const [placed, setPlaced] = useState(false);
  const [ripple, setRipple] = useState<{ id: number; x: number; y: number } | null>(null);
  const [scope, animate] = useAnimate();

  /** Pointer-tip position for the current aim, relative to the container. */
  const tipFor = useCallback((): { x: number; y: number } | null => {
    const container = containerRef.current;
    if (!container) return null;
    const box = container.getBoundingClientRect();
    const key = aim.target.kind === "rest" ? "variable-word" : targetKey(aim.target);
    const element = targets.current.get(key);
    if (!element) return null;
    const r = element.getBoundingClientRect();
    const left = r.left - box.left;
    const top = r.top - box.top;
    switch (aim.target.kind) {
      case "variable-word":
      case "state-word":
        return { x: left + r.width * 0.82, y: top + r.height * 0.72 };
      case "chip":
      case "state-item":
        return { x: left + r.width * 0.7, y: top + r.height * 0.78 };
      case "cta":
        // Park at the button's top-right corner: the pointer body hangs outside, never over the label.
        return { x: left + r.width - 6, y: top + 6 };
      case "rest":
        return { x: left + r.width + 18, y: top + r.height * 0.25 };
      case "map-region":
        // Slightly below the centre of the shape's box, clear of the name label above it.
        return { x: left + r.width * 0.5, y: top + r.height * 0.55 };
      case "element":
        return { x: left + r.width * (aim.target.fx ?? 0.3), y: top + r.height * (aim.target.fy ?? 0.6) };
    }
  }, [aim, containerRef, targets]);

  useLayoutEffect(() => {
    let frame = 0;
    const place = (jump: boolean): boolean => {
      const tip = tipFor();
      if (!tip) return false;
      if (jump || reduced) {
        x.jump(tip.x);
        y.jump(tip.y);
      } else {
        x.set(tip.x);
        y.set(tip.y);
      }
      setPlaced(true);
      return true;
    };
    // The container's ref attaches after this effect on first mount: retry next frame.
    if (!place(!placed)) frame = requestAnimationFrame(() => place(true));
    // Headline slots resize as fonts load and words change; follow them without animating.
    const observer = new ResizeObserver(() => place(true));
    if (containerRef.current) observer.observe(containerRef.current);
    const onResize = () => place(true);
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", onResize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-aim only when the aim changes
  }, [tipFor, reduced]);

  // "Click" on each change: a quick press and a ripple at the tip.
  useEffect(() => {
    if (clicks === 0 || reduced || !scope.current) return;
    void animate(scope.current, { scale: [1, 0.9, 1] }, { duration: 0.28, ease: "easeOut" });
    setRipple({ id: clicks, x: x.get(), y: y.get() });
  }, [clicks, reduced, animate, scope, x, y]);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 hidden sm:block">
      <AnimatePresence>
        {ripple && !reduced && (
          <motion.span
            key={ripple.id}
            className="absolute size-10 rounded-full border-2 border-ink/25"
            style={{ left: ripple.x - 20, top: ripple.y - 20 }}
            initial={{ scale: 0.3, opacity: 0.6 }}
            animate={{ scale: 1.6, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          />
        )}
      </AnimatePresence>

      <motion.div className="absolute left-0 top-0 will-change-transform" style={{ x, y, opacity: placed ? 1 : 0 }}>
        <motion.div
          animate={reduced ? undefined : { y: [0, -2.5, 0], rotate: [-4, 1, -4] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "4px 4px" }}
        >
          <div ref={scope} style={{ transformOrigin: "4px 4px" }}>
            <PointerSvg />
          </div>
          <div className="absolute left-7 top-9 whitespace-nowrap">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={aim.tooltip}
                className="inline-block rounded-full bg-ink px-3 py-1.5 font-sans text-xs font-medium text-white shadow-md"
                initial={{ opacity: 0, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -3 }}
                transition={{ duration: 0.2 }}
              >
                {aim.tooltip}
              </motion.span>
            </AnimatePresence>
          </div>
        </motion.div>
        {/* Outside the bobbing wrapper so chips stay still and easy to click. */}
        {children && <div className="pointer-events-auto absolute left-7 top-[4.4rem] w-72">{children}</div>}
      </motion.div>
    </div>
  );
}

/** Hand-drawn arrow pointer with a smiley, three sparkle lines at the tip and a soft shadow. Tip at (4, 4). Also the Radar Agent on the landing page. */
export function PointerSvg({ className = "" }: { className?: string }) {
  return (
    <svg width="44" height="50" viewBox="0 0 44 50" fill="none" aria-hidden="true" className={`overflow-visible ${className}`}>
      <ellipse cx="20" cy="45" rx="11" ry="2.6" className="fill-ink/10" />
      <path
        d="M4.2 4.3c-.4-.9.5-1.8 1.4-1.4l26.6 11.4c1 .4.9 1.9-.1 2.2l-10.4 3.1c-.4.1-.7.4-.9.8l-4.6 10.3c-.4 1-1.9.9-2.2-.1L4.2 4.3Z"
        className="fill-surface stroke-ink"
        strokeWidth="2.1"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx="13.6" cy="13.4" r="1.15" className="fill-ink" />
      <circle cx="18.1" cy="15.3" r="1.15" className="fill-ink" />
      <path d="M12.6 17.6c1.6 2 4 2.6 5.9 1.4" className="stroke-ink" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M1.6 9.3 -2.6 10.8M3.2 0.9 1.4 -3.2M9.6 1.8 11.6 -2.1" className="stroke-ink" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
