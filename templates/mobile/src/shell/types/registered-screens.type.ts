/**
 * Stackra file contract:
 * Purpose: `RegisteredScreens<C>`, what one start's registration produced: the screens in home-list order and each
 *          refusal (a package whose `register` threw, a screen with a bad or repeated name), so the shell shows the
 *          screens that registered and reports the rest instead of failing the whole app.
 * Boundary: type only; `collectScreens` returns it.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 2).
 */
import type { MobileScreen } from "#src/shell/types/mobile-screen.type";

/** The outcome of registering every product module. */
export type RegisteredScreens<C = unknown> = {
  /** The screens, in home-list order. */
  readonly screens: readonly MobileScreen<C>[];
  /** One line per refusal: which module or screen, and why. */
  readonly problems: readonly string[];
};
