/**
 * Stackra file contract:
 * Purpose: `SiteAnswer`, what the local docs server does for one request path: serve a file of the prerendered site
 *          with its status, or redirect to the canonical path. `resolveSitePath` returns it; `serve-site.ts` acts on it.
 * Boundary: a type only.
 * Runtime: node
 * Governing contract: ADR 0514 (the docs Worker and its asset handling); STA-3392 (launch E3, the docs axe check).
 */

/** What the server does for one request path. */
export type SiteAnswer =
  | {
      /** Serve a file of the site. */
      readonly kind: "file";
      /** The file, relative to the site folder, with `/` separators (`adr/0001-x/index.html`). */
      readonly file: string;
      /** 200 for the file asked for, 404 for the 404 page answering an unknown path. */
      readonly status: 200 | 404;
    }
  | {
      /** Redirect to the canonical path. */
      readonly kind: "redirect";
      /** The path without its trailing slash, the query kept. */
      readonly location: string;
    };
