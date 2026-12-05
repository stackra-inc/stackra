/**
 * Stackra file contract:
 * Purpose: `ShellNavProps`, the props of the console's navigation: the links the bundles registered.
 * Boundary: type only.
 * Runtime: browser
 * Governing contract: ADR 0436 (amendment of 2026-12-04, decision 3).
 */
import type { NavEntry } from "#src/types/nav-entry.type";

/** The props of `ShellNav`. */
export type ShellNavProps = {
  /** The links, in registration order; `ShellNav` groups and orders them. */
  readonly entries: readonly NavEntry[];
};
