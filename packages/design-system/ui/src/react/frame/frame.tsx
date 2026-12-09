/**
 * Stackra file contract:
 * Purpose: the web `Frame`: the chrome around a screenshot or a live widget on a marketing page. A `window` is the app
 *          window (one fine edge, one soft shadow) with a title bar on the same surface: neutral traffic dots and the
 *          address in a pill that ends in an ellipsis before it reaches the dots. A `phone` is an iPhone drawn to its
 *          real proportions (a 390 by 844 point screen in a thin device bezel, 19.5:9), scaled to the width given
 *          (288 px by default): concentric radii, a status bar (9:41, signal, wi-fi, battery), the Dynamic Island, the
 *          home indicator, and its content kept inside the 59 and 34 point safe areas as whole items under a soft fade.
 *          A `plain` border and a `schematic` window (a 30 px title bar with two hairline stripes either side of its
 *          mono title, on the blueprint frame radius) lie flat. It can run past its parent's bottom or end edge, and
 *          docks a pill switcher on its bottom edge.
 * Boundary: chrome only; the content is the caller's. The dots, stripes, status bar, island and home indicator are
 *           neutral decoration hidden from assistive tech. Every colour is a theme token: the device is `graphite-900` with a
 *           `graphite-700` band, the same in light and dark, so it never takes a brand tint. The phone scales through
 *           container units, so one geometry fits any width. The bleed is a negative logical margin and the status bar
 *           and title bar follow the reading direction, so right-to-left mirrors them.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0060 (right-to-left); ADR 0501 (section 9, the blueprint roles; the
 *          surface ladder); STA-2041 (owner Q2).
 */
import { cn } from "@heroui/react";
import type { ReactElement, ReactNode } from "react";

import { Icon } from "#react/icon/icon";
import type { FrameProps } from "#react/frame/frame.props";

/** The frame radius: the kit's `lg` plus one spacing step (4 px); a schematic window takes the blueprint's. */
const RADIUS = "rounded-[calc(var(--radius-lg)+var(--spacing))]";
const SCHEMATIC_RADIUS = "rounded-[var(--blueprint-frame-radius)]";

/** One fine edge on the surface, the ladder's level 1. */
const EDGE = "border border-surface-edge bg-surface";

/** The one soft shadow of a frame that floats over the page (window and phone); plain and schematic lie flat. */
const FLOATING = "shadow-[var(--floating-shadow)]";

/** One hairline stripe pair of a schematic title bar: a top and a bottom rule in the blueprint's rule colour. */
const STRIPE =
  "h-1 min-w-4 flex-1 [border-block:var(--blueprint-rule-width)_solid_var(--blueprint-rule)]";

/** The bleed: a negative logical margin, and no border or rounding on the edge that runs out. */
const BLEED = {
  none: "",
  bottom: "-mb-12 rounded-b-none border-b-0",
  end: "-me-12 rounded-e-none border-e-0",
  "bottom-end": "-mb-12 -me-12 rounded-b-none rounded-e-none border-b-0 border-e-0",
} as const;

/**
 * The phone's geometry in iOS points, scaled by `--frame-u`, one point at the width given: the device is the 390 by
 * 844 screen plus an 8 point bezel on each side (406 by 860), its corner 63 points round the screen's 55. The status
 * bar sits level with the 37 point Dynamic Island, 11 points down; the safe areas are 59 points on top and 34 below,
 * where the 134 by 5 point home indicator rests 8 points up.
 */
const PHONE = {
  /** The container whose width the units measure: 288 px by default, never wider than its parent. */
  root: "@container mx-auto w-72 max-w-full",
  device:
    "relative aspect-[406/860] w-full [--frame-u:calc(100cqw/406)] rounded-[calc(63*var(--frame-u))] bg-graphite-900 p-[calc(8*var(--frame-u))] ring-1 ring-graphite-700",
  screen:
    "relative isolate size-full overflow-hidden rounded-[calc(55*var(--frame-u))] bg-background text-foreground",
  statusBar:
    "absolute inset-x-0 top-[calc(11*var(--frame-u))] grid h-[calc(37*var(--frame-u))] grid-cols-[1fr_calc(126*var(--frame-u))_1fr] items-center",
  time: "justify-self-center text-[length:calc(17*var(--frame-u))] font-semibold leading-none tabular-nums",
  // Darker than the device, so the island still shows on a dark screen.
  island: "size-full rounded-[var(--radius-pill)] bg-[oklch(from_var(--ink)_calc(l*0.4)_c_h)]",
  icons: "flex items-center justify-self-center gap-[calc(5*var(--frame-u))]",
  glyph: "size-[calc(19*var(--frame-u))]",
  batteryGlyph: "size-[calc(26*var(--frame-u))]",
  // A column that wraps: an item that does not fit moves to a second column out of sight, so no item is cut in half,
  // and the last whole one fades into the bottom safe area.
  content:
    "absolute inset-x-0 top-[calc(59*var(--frame-u))] bottom-0 flex flex-col flex-wrap content-start overflow-hidden pb-[calc(34*var(--frame-u))] *:w-full *:shrink-0 [mask-image:linear-gradient(to_bottom,var(--ink)_calc(100%_-_46*var(--frame-u)),transparent_calc(100%_-_10*var(--frame-u)))]",
  homeIndicator:
    "absolute inset-x-0 bottom-[calc(8*var(--frame-u))] mx-auto h-[calc(5*var(--frame-u))] w-[calc(134*var(--frame-u))] rounded-[var(--radius-pill)] bg-foreground",
} as const;

/** The time every product shot shows: a number, never translated. */
const STATUS_TIME = "9:41";

/** A neutral traffic dot, never a brand tint: the foreground at a low share, in light and dark. */
const DOT =
  "size-2.5 rounded-[var(--radius-pill)] bg-[color-mix(in_oklab,var(--foreground)_16%,transparent)]";

/** The phone: the device, its screen, the status bar with the island, the content and the home indicator. */
function Phone({ children }: { readonly children: ReactNode }): ReactElement {
  return (
    <div data-slot="frame-device" className={cn(PHONE.device, FLOATING)}>
      <div data-slot="frame-screen" className={PHONE.screen}>
        {/* First, so the status bar and the home indicator paint over it in document order, with no layer. */}
        <div data-slot="frame-content" className={PHONE.content}>
          {children}
        </div>
        <div data-slot="frame-status-bar" aria-hidden="true" className={PHONE.statusBar}>
          {/* Digits keep their order in a right-to-left page; the bar itself mirrors. */}
          <span dir="ltr" className={PHONE.time}>
            {STATUS_TIME}
          </span>
          <span data-slot="frame-island" className={PHONE.island} />
          <span data-slot="frame-status-icons" className={PHONE.icons}>
            <Icon name="signal" className={PHONE.glyph} strokeWidth={2.5} isMirroredInRtl={false} />
            <Icon name="wifi" className={PHONE.glyph} strokeWidth={2.5} isMirroredInRtl={false} />
            <Icon
              name="battery-full"
              className={PHONE.batteryGlyph}
              strokeWidth={2}
              isMirroredInRtl={false}
            />
          </span>
        </div>
        <span data-slot="frame-home-indicator" aria-hidden="true" className={PHONE.homeIndicator} />
      </div>
    </div>
  );
}

/** A window, phone, schematic or plain frame around a screenshot or a live widget. */
export function Frame({
  variant = "window",
  title,
  children,
  bleed = "none",
  tabs,
  className,
}: FrameProps): ReactElement {
  const isPhone = variant === "phone";
  return (
    <div
      data-slot="frame"
      data-variant={variant}
      className={cn(
        "relative",
        isPhone ? PHONE.root : "overflow-hidden",
        !isPhone && EDGE,
        !isPhone && (variant === "schematic" ? SCHEMATIC_RADIUS : RADIUS),
        variant === "window" && FLOATING,
        BLEED[bleed],
        className,
      )}
    >
      {variant === "window" ? (
        <div
          data-slot="frame-bar"
          className="grid h-9 grid-cols-[3.25rem_minmax(0,1fr)_3.25rem] items-center gap-2 border-b border-surface-hairline px-3"
        >
          <span aria-hidden="true" className="flex gap-1.5">
            {[0, 1, 2].map((dot) => (
              <span key={dot} className={DOT} />
            ))}
          </span>
          {title ? (
            <span
              data-slot="frame-address"
              className="mx-auto flex h-6 w-full min-w-0 max-w-sm items-center justify-center rounded-[var(--radius-pill)] bg-background px-3"
            >
              {/* An address in a right-to-left page: isolated, so it keeps its punctuation and ends in an ellipsis. */}
              <span dir="auto" className="min-w-0 truncate font-mono text-xs text-muted">
                {title}
              </span>
            </span>
          ) : null}
        </div>
      ) : null}
      {variant === "schematic" ? (
        <div
          data-slot="frame-bar"
          className="flex h-7.5 items-center gap-3 border-b border-surface-hairline px-3"
        >
          <span aria-hidden="true" className={STRIPE} />
          {title ? (
            <>
              {/* A file name, isolated like the window title. */}
              <span
                dir="auto"
                className="min-w-0 max-w-[70%] shrink truncate font-mono text-xs text-muted"
              >
                {title}
              </span>
              <span aria-hidden="true" className={STRIPE} />
            </>
          ) : null}
        </div>
      ) : null}
      {isPhone ? (
        <Phone>{children}</Phone>
      ) : (
        <div data-slot="frame-content" className="relative">
          {children}
        </div>
      )}
      {tabs ? (
        <div data-slot="frame-tabs" className="absolute inset-x-0 bottom-3 flex justify-center">
          {tabs}
        </div>
      ) : null}
    </div>
  );
}
