/**
 * Stackra file contract:
 * Purpose: `ConsoleShell`, the parts of the console line's `ShellRegistry` (`stackra/console@0`, and Figentra OS's
 *          `os/console@3`) this package's `./console` entry uses: the startup record's locales, and the calls that add
 *          routes under the console's chrome and links to its navigation.
 * Boundary: type only, structural: the line hands its full registry, and this package names only what it calls, so it
 *           needs no dependency on the line.
 * Runtime: browser
 * Governing contract: ADR 0436 (decisions 2 and 4, amendment of 2026-12-04); ADR 0164.
 */
import type { RouteObject } from "react-router";

/** What this package registers into the console. */
export type ConsoleShell = {
  /** The page's startup record: its default locale names the language links are written in. */
  readonly record: { readonly locales: { readonly default: string } };
  /** Adds routes under the console's layout. */
  readonly route: (...routes: RouteObject[]) => void;
  /** Adds links to the console's navigation. */
  readonly nav: (
    ...entries: {
      readonly label: string;
      readonly path: string;
      readonly group?: string;
      readonly order?: number;
    }[]
  ) => void;
};
