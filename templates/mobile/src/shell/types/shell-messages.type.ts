/**
 * Stackra file contract:
 * Purpose: `ShellMessages`, the keys of the shell's own words (its chrome, not a product's screens) that every
 *          language in `SHELL_MESSAGES` fills.
 * Boundary: type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 2).
 */

/** The keys every language fills. */
export type ShellMessages = {
  /** The home screen's header. */
  readonly home: string;
  /** Shown while the product packages register. */
  readonly loading: string;
  /** The home screen's lead when no package registered a screen. */
  readonly emptyTitle: string;
  /** What to do about it. */
  readonly emptyBody: string;
  /** The heading over the refusals list. */
  readonly problemsTitle: string;
};
