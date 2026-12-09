/**
 * Stackra file contract:
 * Purpose: the web `Modal` on HeroUI v3's Modal: one root that draws HeroUI's root, backdrop, container and dialog
 *          around the caller's parts, so an app writes `Modal` and its `Header`, `Title`, `Body`, `Footer` and `Close`
 *          and nothing else. It maps the shared contract onto HeroUI (`size`, `position` to HeroUI's `placement`,
 *          `isDismissable` and `isKeyboardDismissDisabled` to the backdrop, `label` to `aria-label`) and passes every
 *          other HeroUI dialog prop through unchanged. `motion` picks the entrance: `slide-up` rises from the bottom
 *          edge, `stick-top` drops from the top and stays flush with it, `slide-side` slides in from the inline-end side
 *          as a full-height panel (logical `end`, so it is the left in right-to-left).
 *          `size="window"` is the large window over the app: `MODAL_WINDOW_SIZE` (through the `--modal-window-width`
 *          and `--modal-window-height` variables) on HeroUI's `cover`, over the theme's backdrop colour at 45 % with no
 *          blur. `Modal.Expand` fills the screen with it, 12 px clear of the edges; below the desktop breakpoint
 *          (1024 px) it is HeroUI's `full` screen, rising from the bottom as a sheet. The dialog carries the shape as
 *          `data-window`, and `onOpenOutside` runs on Mod+Shift+Enter.
 * Boundary: no styling of its own beyond the motion classes (tw-animate's, which HeroUI's styles already ship); at the
 *           `reduced` motion level a motion becomes a fade, at `none` nothing plays; the look is HeroUI's, themed by `@stackra/tokens`. React Aria traps focus in the
 *           dialog, hides the page behind it from assistive technology and returns focus to the element that opened
 *           it. A footer button with `slot="close"` closes the modal without any state. A route-bound modal and the
 *           stack of overlays are `@stackra/navigation`'s.
 *           While open it is the topmost shortcut scope (page shortcuts pause) and `onConfirm` runs on Mod+Enter (ADR 0508).
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0303 (decision 7); ADR 0312; ADR 0165 (HeroUI v3 on web); owner
 *          decision 6 of STA-350 (thin wrappers); WCAG 2.2 SC 2.1.2, 2.4.3 and 4.1.2; STA-3811 (the Settings window).
 */
/* oxlint-disable react/only-export-components -- the compound is Object.assign(Root, parts), so the export is the
   root function, which React Refresh takes as a component; the boundary holds (rule-gap B-6). */
import { Modal as HeroModal } from "@heroui/react";
import type { CSSProperties, ReactElement } from "react";

import type { ModalWindowShape } from "#contracts/enums/modal-window-shape.enum";
import type { MotionLevel } from "#contracts/enums/motion-level.enum";
import type { OverlayMotion } from "#contracts/enums/overlay-motion.enum";

import { MODAL_WINDOW_SIZE } from "#core/constants/modal-window-size.constant";
import { omitUndefined } from "#core/functions/omit-undefined.function";
import { useModalWindow } from "#react/hooks/use-modal-window";
import { ModalClose } from "#react/modal/modal-close";
import { ModalExpand } from "#react/modal/modal-expand";
import { ModalTitle } from "#react/modal/modal-title";
import type { ModalProps } from "#react/modal/modal.props";
import { useMotion } from "#react/design-system-provider/use-motion";
import { ModalEscapeContext } from "#react/modal/modal-escape-context";
import { ModalShortcuts } from "#react/modal/modal-shortcuts";
import { ModalWindowContext } from "#react/modal/modal-window-context";
import { useBreakpoint } from "#react/use-breakpoint/use-breakpoint";

/** Where each motion sits: HeroUI's placement, and the container's and the dialog's classes. */
const LAYOUT: Readonly<
  Record<OverlayMotion, { placement: "top" | "bottom"; container: string; dialog: string }>
> = {
  "slide-up": { placement: "bottom", container: "", dialog: "" },
  "stick-top": {
    placement: "top",
    container: "pt-0 sm:pt-0",
    dialog: "rounded-t-none",
  },
  "slide-side": {
    placement: "top",
    container: "ms-auto h-full items-stretch p-0 sm:w-auto sm:p-0",
    dialog: "h-full max-h-none rounded-e-none sm:min-w-96",
  },
};

/** The entrance and exit of each motion at the full level: a full slide in place of HeroUI's zoom. */
const SLIDE: Readonly<Record<OverlayMotion, string>> = {
  "slide-up":
    "data-[entering=true]:zoom-in-100 data-[entering=true]:slide-in-from-bottom-full data-[exiting=true]:zoom-out-100 data-[exiting=true]:slide-out-to-bottom-full data-[entering=true]:duration-(--duration-slow)",
  "stick-top":
    "data-[entering=true]:zoom-in-100 data-[entering=true]:slide-in-from-top-full data-[exiting=true]:zoom-out-100 data-[exiting=true]:slide-out-to-top-full data-[entering=true]:duration-(--duration-slow)",
  "slide-side":
    "data-[entering=true]:zoom-in-100 data-[entering=true]:slide-in-from-end data-[exiting=true]:zoom-out-100 data-[exiting=true]:slide-out-to-end data-[entering=true]:duration-(--duration-slow)",
};

/** The motion classes of the container at a motion level. */
function motionClassName(motion: OverlayMotion, level: MotionLevel): string {
  if (level === "none") return "data-[entering=true]:animate-none data-[exiting=true]:animate-none";
  if (level === "reduced")
    return "data-[entering=true]:zoom-in-100 data-[entering=true]:slide-in-from-top-0 data-[entering=true]:slide-in-from-bottom-0 data-[exiting=true]:zoom-out-100";
  return SLIDE[motion];
}

/**
 * Each shape of a window: HeroUI's size under it, and the container's and the dialog's classes. The window sits at
 * its own size, never closer than 16 px to the screen's edges; expanded, it fills the screen less 12 px a side and
 * keeps its corners and shadow; the sheet is HeroUI's full screen, with neither.
 */
const WINDOW: Readonly<
  Record<ModalWindowShape, { size: "cover" | "full"; container: string; dialog: string }>
> = {
  window: {
    size: "cover",
    container: "p-4 sm:p-4",
    dialog: "h-(--modal-window-height) min-h-0 w-(--modal-window-width) max-w-full",
  },
  expanded: { size: "cover", container: "p-3 sm:p-3", dialog: "" },
  sheet: { size: "full", container: "", dialog: "" },
};

/** A window's scrim: the theme's backdrop colour at 45 % with no blur, so the app stays in view around it. */
const WINDOW_SCRIM = "bg-[color:oklch(from_var(--backdrop)_l_c_h_/_0.45)]";

/** The modal root: HeroUI's root, backdrop, container and dialog in one, holding the caller's parts. */
function ModalRoot({
  children,
  trigger,
  isOpen,
  defaultOpen,
  onOpenChange,
  isDismissable,
  isKeyboardDismissDisabled,
  size,
  position,
  motion,
  label,
  className,
  style,
  onConfirm,
  confirmShortcut,
  isExpanded,
  defaultExpanded,
  onExpandedChange,
  onOpenOutside,
  ...rest
}: ModalProps): ReactElement {
  const level = useMotion();
  const { sizeClass } = useBreakpoint();
  const windowState = useModalWindow({
    size,
    isExpanded,
    defaultExpanded,
    onExpandedChange,
    isCompact: sizeClass !== "desktop",
  });
  const fit = windowState ? WINDOW[windowState.shape] : undefined;
  // The sheet rises from the bottom, unless the caller picked an entrance.
  const entrance = motion ?? (windowState?.shape === "sheet" ? "slide-up" : undefined);
  const layout = entrance ? LAYOUT[entrance] : undefined;
  const containerClassName = [
    layout?.container,
    entrance ? motionClassName(entrance, level) : "",
    fit?.container,
  ]
    .filter(Boolean)
    .join(" ");
  const dialogClassName = [layout?.dialog, fit?.dialog, className].filter(Boolean).join(" ");
  // A window's size reaches the dialog's classes through two variables, inert until a class reads them.
  const dialogStyle = windowState
    ? ({
        ...(typeof style === "object" ? style : {}),
        "--modal-window-width": MODAL_WINDOW_SIZE.width,
        "--modal-window-height": MODAL_WINDOW_SIZE.height,
      } as CSSProperties)
    : style;
  return (
    <HeroModal.Root {...omitUndefined({ isOpen, defaultOpen, onOpenChange })}>
      {trigger}
      <HeroModal.Backdrop
        {...omitUndefined({ isDismissable, isKeyboardDismissDisabled })}
        {...(windowState ? { className: WINDOW_SCRIM } : {})}
      >
        <HeroModal.Container
          {...omitUndefined({
            size: size === "window" ? fit?.size : size,
            placement: layout?.placement ?? position,
          })}
          {...(containerClassName ? { className: containerClassName } : {})}
        >
          <HeroModal.Dialog
            {...rest}
            {...(dialogClassName ? { className: dialogClassName } : {})}
            {...omitUndefined({ style: dialogStyle })}
            data-window={windowState?.shape}
            {...(label ? { "aria-label": label } : {})}
          >
            <ModalWindowContext value={windowState}>
              <ModalEscapeContext value={!isKeyboardDismissDisabled}>
                <ModalShortcuts
                  onConfirm={onConfirm}
                  confirmShortcut={confirmShortcut}
                  onOpenOutside={onOpenOutside}
                >
                  {children}
                </ModalShortcuts>
              </ModalEscapeContext>
            </ModalWindowContext>
          </HeroModal.Dialog>
        </HeroModal.Container>
      </HeroModal.Backdrop>
    </HeroModal.Root>
  );
}

/** The parts of the compound, typed from HeroUI's own so the declaration output can name them. */
interface ModalParts {
  /** The header: a column for the title. */
  readonly Header: typeof HeroModal.Header;
  /** The title, a heading placed in the outline by its `level`, which also names the dialog. */
  readonly Title: typeof ModalTitle;
  /** The body, which scrolls inside the dialog when the content is long. */
  readonly Body: typeof HeroModal.Body;
  /** The footer: a row for actions. */
  readonly Footer: typeof HeroModal.Footer;
  /** The close button in the corner, named by its required `label`. */
  readonly Close: typeof ModalClose;
  /** The Expand button of a `size="window"` modal: fills the screen with the window, then restores it. */
  readonly Expand: typeof ModalExpand;
}

/**
 * A modal dialog: a centred panel over a backdrop that blocks the page until it closes. Open it from a `trigger`, or
 * drive it with `isOpen` and `onOpenChange`; fill it with `Modal.Header`, `Modal.Title`, `Modal.Body`, `Modal.Footer`
 * and `Modal.Close`, and a `size="window"` page that needs the room with `Modal.Expand`.
 */
export const Modal: typeof ModalRoot & ModalParts = Object.assign(ModalRoot, {
  Header: HeroModal.Header,
  Title: ModalTitle,
  Body: HeroModal.Body,
  Footer: HeroModal.Footer,
  Close: ModalClose,
  Expand: ModalExpand,
});
