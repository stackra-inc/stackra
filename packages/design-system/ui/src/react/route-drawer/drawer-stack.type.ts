/**
 * Stackra file contract:
 * Purpose: `DrawerStack`, the stacked layers a drawer hosts, as `useDrawerStack()` returns them: open or close a
 *          `StackedDrawer` declared inside the drawer by its id, and ask whether one is open. An open layer has an
 *          address (`?layer=`) when the app gave a `DrawerUrlProvider`.
 * Boundary: types only; `register` is the `StackedDrawer`'s own and returns its unregister.
 * Runtime: browser
 * Governing contract: ADR 0305 (one declaration per file); ADR 0317 (2026-10-28 amendment, stacked overlays); STA-3051.
 */

/** The stacked layers of one drawer. */
export interface DrawerStack {
  /** The depth of the drawer that hosts the layers; a layer opened from it sits one deeper. */
  readonly depth: number;
  /** Opens the stacked layer `id` once no overlay is animating, and writes it into the address. */
  readonly open: (id: string) => void;
  /** Closes the stacked layer `id` and takes it, and any layer over it, out of the address. */
  readonly close: (id: string) => void;
  /** Whether the stacked layer `id` is open. */
  readonly isOpen: (id: string) => boolean;
  /** Declares the stacked layer `id`; a layer the address names opens on registering. Returns its unregister. */
  readonly register: (id: string) => () => void;
}
