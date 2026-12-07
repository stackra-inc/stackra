/**
 * Stackra file contract:
 * Purpose: the `./shell` entry of @stackra/stackra-mobile: the types a product package's `./native` entry writes its
 *          `register(shell)` against (`MobileShell`, `MobileScreen`), so a package depends on the line for types only.
 * Boundary: types only; nothing here runs in a package.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 2).
 */
export type { MobileScreen } from "#src/shell/types/mobile-screen.type";
export type { MobileShell } from "#src/shell/types/mobile-shell.type";
