/**
 * Stackra file contract:
 * Purpose: `MobileShell<C>`, what a product package's `register(shell)` receives from the mobile shell: the capability
 *          flags this build kept (the runway entry's `capabilities`, from `expo.extra.capabilities`), the active locale
 *          and its direction, and `screen()` to add a screen.
 * Boundary: type only; `collectScreens` makes the one instance a start uses. A package never reaches past it into
 *           the shell's navigation or providers.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decisions 2 and 3: capability flags decide what a build holds).
 */
import type { MobileScreen } from "#src/shell/types/mobile-screen.type";

/** The registry a product package fills. */
export type MobileShell<C = unknown> = {
  /** The capability flags this build kept; a package checks one before it offers a native feature. */
  readonly capabilities: readonly string[];
  /** The active locale's language (`en`, `ar`). */
  readonly locale: string;
  /** True when the active locale reads right to left. */
  readonly rtl: boolean;
  /** Adds a screen; a second screen with the same name is refused and reported, never replaces the first. */
  readonly screen: (screen: MobileScreen<C>) => void;
};
