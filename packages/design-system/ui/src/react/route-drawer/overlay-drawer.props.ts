/**
 * Stackra file contract:
 * Purpose: `OverlayDrawerProps`, the props of `OverlayDrawer`, the overlay base every drawer addressed by the URL is
 *          built on: its open state and the callback after its exit, its width and the kind its width is remembered
 *          under, its name, whether it holds a form, and a preview beside it.
 * Boundary: types only. `RouteDrawer` and `StackedDrawer` take these without the open state, which they own.
 * Runtime: browser
 * Governing contract: ADR 0305 (one declaration per file); ADR 0302 (decision 3); STA-3051; owner ruling 2026-12-08
 *          (one drawer width scale, the old sizes deprecated, STA-3811).
 */
import type { ReactNode } from "react";

import type { DrawerWidth } from "#contracts/enums/drawer-width.enum";
import type { RouteDrawerSize } from "#contracts/enums/route-drawer-size.enum";

/** Props of `OverlayDrawer`. */
export interface OverlayDrawerProps {
  /** Whether the drawer is open; it animates in and out as this changes. */
  readonly isOpen: boolean;
  /** Called with false once a close is decided (Close, Escape, a press outside, a swipe, ⌘[ or `requestClose`). */
  readonly onOpenChange: (isOpen: boolean) => void;
  /** Called after the exit animation has finished: navigate away or unmount here. */
  readonly onExited?: (() => void) | undefined;
  /**
   * The width it opens at: `narrow` (400 px), `standard` (640 px, the default), `wide` (960 px) or `full`. The width
   * menu in a `ResourceDrawer`'s head, the W key and the resize edge change it. The third layer of a stack is always
   * `full`, and below 900 px the drawer is a bottom sheet whatever its width.
   */
  readonly width?: DrawerWidth | undefined;
  /**
   * The old width it opens at, drawn at the nearest step: `narrow` (560 px) and `standard` (760 px) as `standard`
   * (640 px), `wide` (1040 px) as `wide` (960 px). `width` wins when both are given.
   *
   * @deprecated Use `width`; the old `narrow` and `standard` are `width="standard"`, the old `wide` is `width="wide"`.
   * Removed in the next minor release.
   */
  readonly size?: RouteDrawerSize | undefined;
  /**
   * What the drawer shows (`invoice`, `guardian`): a width the person sets by the resize edge or the width menu is
   * remembered under it in this browser. Drawers without a kind share their step's width.
   */
  readonly kind?: string | undefined;
  /** The accessible name when the content has no title; a `ResourceDrawer` title names it otherwise. */
  readonly label?: string | undefined;
  /**
   * True when the drawer holds a form: below 900 px it opens at its full height instead of resting part way, and below
   * 640 px it fills the screen.
   */
  readonly isForm?: boolean | undefined;
  /**
   * A live preview beside the drawer (an email, a page, a widget). From 1024 px it fills the screen on the page side
   * of the drawer with no scrim, so the person sees the result while editing; narrower windows show the drawer alone.
   */
  readonly preview?: ReactNode;
  /** The accessible name of the preview, in the app's language. Defaults to "Preview". */
  readonly previewLabel?: string | undefined;
  /** The drawer's content, usually a `ResourceDrawer`. */
  readonly children?: ReactNode;
}
