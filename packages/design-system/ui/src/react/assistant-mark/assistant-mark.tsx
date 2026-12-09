/**
 * Stackra file contract:
 * Purpose: the web `AssistantMark`: Stackra's neutral AI mark, a rounded tile with a four-point spark, in the theme's
 *          `--assistant-mark` and `--assistant-mark-glyph`. Working, the spark pulses; error, it flattens to a bar. A
 *          product's own mark (the mark's `mark`, else the nearest `AssistantIdentityProvider`'s) is drawn instead, in
 *          the same square, named or hidden the same way.
 * Boundary: a mark only. It never mirrors in right-to-left (a logo keeps its shape): a product's mark sits in a
 *           left-to-right square. The pulse stops under reduced motion (states change by the frame, not by animation).
 * Runtime: browser
 * Governing contract: ADR 0507 (decision 4, as amended by STA-3880: Stackra's mark is neutral, a product passes its
 *                     own); WCAG 2.2 SC 1.1.1, 2.3.3.
 */
import { cn } from "@heroui/react";
import { motion, useReducedMotion } from "motion/react";
import type { ReactElement } from "react";

import { useAssistantMark } from "#react/hooks/use-assistant-mark";
import type { AssistantMarkProps } from "#react/assistant-mark/assistant-mark.props";

/** The rounded tile (48 units). */
const TILE =
  "M14 4H34A10 10 0 0 1 44 14V34A10 10 0 0 1 34 44H14A10 10 0 0 1 4 34V14A10 10 0 0 1 14 4Z";
/** The four-point spark. */
const SPARK =
  "M24 11C25.2 19.2 28.8 22.8 37 24C28.8 25.2 25.2 28.8 24 37C22.8 28.8 19.2 25.2 11 24C19.2 22.8 22.8 19.2 24 11Z";
/** The error glyph: a flat bar, no motion. */
const FLAT = "M14 22.5H34V25.5H14Z";

/** The spark's pulse: half a 1400ms loop, alternating. */
const PULSE = {
  // oxlint-disable-next-line stackra/no-literal-duration -- reason: half of the mark's 1400ms pulse loop, not a theme step
  duration: 0.7,
  repeat: Infinity,
  repeatType: "reverse" as const,
  ease: "easeInOut" as const,
};

/** Draws the neutral AI mark, whose spark pulses while the assistant works and flattens on an error, or the product's own mark. */
export function AssistantMark({
  label,
  mark,
  status: given,
  size,
  className,
}: AssistantMarkProps): ReactElement {
  const isReduced = useReducedMotion() ?? false;
  const { side, status, productMark } = useAssistantMark({ mark, size, status: given });
  const root = {
    "data-slot": "assistant-mark",
    "data-status": status,
    ...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true }),
  };
  if (productMark !== undefined)
    return (
      <span
        {...root}
        dir="ltr"
        className={cn("inline-grid shrink-0 place-items-center", className) ?? ""}
        style={{ width: side, height: side }}
      >
        {productMark}
      </span>
    );
  const glyph = status === "error" ? FLAT : SPARK;
  return (
    <svg
      {...root}
      viewBox="0 0 48 48"
      width={side}
      height={side}
      className={cn("shrink-0", className) ?? ""}
    >
      <path fill="var(--assistant-mark)" d={TILE} />
      {status === "working" && !isReduced ? (
        <motion.path
          fill="var(--assistant-mark-glyph)"
          d={glyph}
          animate={{ opacity: [1, 0.45] }}
          transition={PULSE}
        />
      ) : (
        <path fill="var(--assistant-mark-glyph)" d={glyph} />
      )}
    </svg>
  );
}
