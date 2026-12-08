/**
 * Stackra file contract:
 * Purpose: the web `SegmentedControl`: React Aria's RadioGroup drawn as a track of exclusive choices on the control radius, with a raised thumb
 *          that slides to the chosen one (the theme's `base` step). Arrow keys move the choice and follow the reading
 *          direction; every choice is a radio named by its label.
 * Boundary: the thumb is placed at the chosen radio's LOGICAL start (`inset-inline-start`, measured by
 *           `logicalStartOf`), so the same number is right in LTR and RTL even when it was measured before the page's
 *           `dir` flipped (STA-3708); it is measured again whenever the track resizes (phone width, a late font) and
 *           moves by CSS transition, none under reduced motion. Controlled by `selectedKey` or starting from
 *           `defaultSelectedKey` (else the first item).
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0329 (motion layer); wave 3c mobile interactions (owner approval
 *          2026-10-28); WAI-ARIA 1.2 radio group pattern.
 */
import type { ReactElement } from "react";
import { cn } from "@heroui/react";
import { useLayoutEffect, useRef, useState } from "react";
import { Radio, RadioGroup } from "react-aria-components";

import type { Size } from "#contracts/enums/size.enum";
import type { SegmentedControlProps } from "#react/segmented-control/segmented-control.props";
import { logicalStartOf } from "#react/segmented-control/logical-start-of.function";
import { SlotIcon } from "#react/slot-icon/slot-icon";

/** The segment height and text of each size. */
const SIZE: Readonly<Record<Size, string>> = Object.freeze({
  sm: "h-7 px-2.5 text-xs",
  md: "h-8 px-3 text-sm",
  lg: "h-10 px-4 text-base",
});

/** A few exclusive choices with a sliding thumb (Day / Week / Month). */
export function SegmentedControl({
  items,
  selectedKey,
  defaultSelectedKey,
  onSelectionChange,
  label,
  isDisabled = false,
  size = "md",
  isFullWidth = false,
  className,
  ...rest
}: SegmentedControlProps): ReactElement {
  const [ownKey, setOwnKey] = useState(defaultSelectedKey ?? items[0]?.id);
  const selected = selectedKey ?? ownKey;
  const group = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<{ start: number; width: number } | null>(null);

  useLayoutEffect(() => {
    const track = group.current;
    /** Measures the chosen segment again and moves the thumb to it (logical, so right in either direction). */
    const measure = () => {
      const chosen = track?.querySelector<HTMLElement>(
        `[data-key="${CSS.escape(selected ?? "")}"]`,
      );
      const next = track && chosen ? logicalStartOf(track, chosen) : null;
      // Keep the same object when nothing moved, so an observer callback does not re-render for nothing.
      setThumb((prev) =>
        prev !== null && next !== null && prev.start === next.start && prev.width === next.width
          ? prev
          : next,
      );
    };
    measure();
    // A phone-width reflow, a late web font or a translated label changes the segments' widths without any prop
    // changing; the observer measures again then. jsdom and very old browsers have no ResizeObserver: the effect's
    // dependencies still re-measure on every prop change there.
    if (track === null || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    for (const segment of track.querySelectorAll<HTMLElement>("[data-key]")) {
      observer.observe(segment);
    }
    return () => observer.disconnect();
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- items, size and isFullWidth are not read: a change to any moves the chosen segment, so the thumb is measured again
  }, [selected, items, size, isFullWidth]);

  return (
    <RadioGroup
      {...rest}
      ref={group}
      aria-label={label}
      orientation="horizontal"
      isDisabled={isDisabled}
      {...(selected === undefined ? {} : { value: selected })}
      onChange={(key) => {
        setOwnKey(key);
        onSelectionChange?.(key);
      }}
      data-slot="segmented-control"
      // The control radius; the thumb and segments sit 0.25rem inside it, at the inner radius.
      style={{ borderRadius: "var(--radius-control)" }}
      className={
        cn(
          // The segmented-track role: the default fill in studio, an ultra-thin capsule in front (ADR 0320 as amended).
          "material-role-segmented-track relative flex p-1",
          isFullWidth ? "w-full" : "w-fit",
          isDisabled && "opacity-(--disabled-opacity)",
          className,
        ) ?? ""
      }
    >
      {thumb === null ? null : (
        <span
          aria-hidden="true"
          data-slot="segmented-control-thumb"
          // Logical placement (STA-3708): `insetInlineStart` is the start edge in the live direction, so the thumb
          // follows the chosen option in English and in Arabic. It slides by transitioning that inset and the width.
          className="absolute inset-y-1 bg-segment shadow-(--raised-shadow) transition-[inset-inline-start,width] duration-(--duration-indicator) ease-(--ease-indicator) motion-reduce:transition-none"
          style={{
            width: thumb.width,
            insetInlineStart: thumb.start,
            borderRadius: "var(--radius-control-inner)",
          }}
        />
      )}
      {items.map((item) => (
        <Radio
          key={item.id}
          value={item.id}
          data-key={item.id}
          style={{ borderRadius: "var(--radius-control-inner)" }}
          isDisabled={item.isDisabled === true}
          className={({ isSelected, isFocusVisible }) =>
            cn(
              "relative flex cursor-pointer items-center justify-center gap-1.5 font-medium outline-none",
              SIZE[size],
              isFullWidth && "flex-1",
              isSelected ? "text-foreground" : "text-muted",
              isFocusVisible && "ring-2 ring-focus",
              item.isDisabled && "cursor-not-allowed opacity-(--disabled-opacity)",
            ) ?? ""
          }
        >
          <SlotIcon icon={item.icon} />
          {item.label}
        </Radio>
      ))}
    </RadioGroup>
  );
}
