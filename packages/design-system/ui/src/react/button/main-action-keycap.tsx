/**
 * Stackra file contract:
 * Purpose: `MainActionKeycap`, the inset keycap at the inline end of a main action (`Button isMainAction`): the
 *          package's `ShortcutHint` (HeroUI's Kbd, the platform's keys, left to right in Arabic too) in the label's
 *          colour on the core fill, with a faint edge and a 2 px lip. While the button is pressed the lip folds, the
 *          theme's pressed shadow shows inside the cap and it sinks 1 px; reduced motion keeps the shadow, not the
 *          travel. Its keys are part of the button's name ("Approve A"), after a space no flex row draws.
 * Boundary: web only (a phone has no keys to show); draws nothing without keys. The button carries
 *           `group/main-action`, whose `data-pressed` the cap reads. Not exported from `./react`.
 * Runtime: browser
 * Governing contract: ADR 0520 (one main action); ADR 0508 (hints are HeroUI's Kbd); WCAG 2.2 SC 2.5.3 (label in name)
 *          and SC 2.3.3.
 */
import { cn } from "@heroui/react";
import type { ReactElement } from "react";

import { useMotion } from "#react/design-system-provider/use-motion";
import { ShortcutHint } from "#react/shortcut-hint/shortcut-hint";

/** The props of the keycap. */
interface MainActionKeycapProps {
  /** The binding the button shows inline (`a`, `mod+enter`), or undefined when it shows none. */
  readonly keys: string | undefined;
}

/** The keycap of a main action, or nothing without keys. */
export function MainActionKeycap({ keys }: MainActionKeycapProps): ReactElement | null {
  const isFullMotion = useMotion() === "full";
  if (keys === undefined) return null;
  return (
    <>
      {/* Keeps the words and the keys apart in the button's name; a flex row draws no space. */}{" "}
      <ShortcutHint
        keys={keys}
        className={
          cn(
            "ms-1 -me-1.5 h-5 min-w-5 justify-center border border-b-2 border-current/25 bg-current/10 px-1 font-mono text-xs text-inherit",
            "group-data-[pressed=true]/main-action:border-b group-data-[pressed=true]/main-action:bg-current/20 group-data-[pressed=true]/main-action:shadow-(--pressed-shadow)",
            isFullMotion && "group-data-[pressed=true]/main-action:translate-y-px",
          ) ?? ""
        }
      />
    </>
  );
}
