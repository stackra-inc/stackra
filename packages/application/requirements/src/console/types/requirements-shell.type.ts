/**
 * Stackra file contract:
 * Purpose: `RequirementsShell`, the parts of the console line's `ShellRegistry` the Requirements Center's `./console`
 *          entry uses: the startup record (API base, locales), the session's bearer token, and the route and
 *          navigation registrars.
 * Boundary: type only, structural: a package never imports an app (`templates/console`), so it names the fields it
 *           reads. gen's surface bundle passes the shell it got from the line straight through to `register`.
 * Runtime: browser
 * Governing contract: ADR 0436 (amendment of 2026-12-04); ADR 0515; the console line's README ("A bundle module");
 *                     STA-3735.
 */
import type { ReactNode } from "react";

/**
 * What `register` and the page read from the shell.
 *
 * @example
 * register({ record, session, route: (...r) => routes.push(...r), nav: (...n) => links.push(...n) });
 */
export type RequirementsShell = {
  /** The page's startup record; absent fields fall back (same-origin API, English). */
  readonly record?: {
    /** The API base URL, ending in `/`; absent when the API is the page's own origin. */
    readonly api?: string | undefined;
    /** The default and enabled locales of the page. */
    readonly locales?: { readonly default: string } | undefined;
  };
  /** The signed-in session; its bearer token authenticates every call. */
  readonly session?: { readonly token?: string | undefined };
  /** Adds routes under the shell's layout (React Router route objects). */
  readonly route: (...routes: { readonly path: string; readonly element: ReactNode }[]) => void;
  /** Adds links to the shell's navigation. */
  readonly nav: (
    ...entries: {
      readonly label: string;
      readonly path: string;
      readonly group?: string;
      readonly order?: number;
    }[]
  ) => void;
};
