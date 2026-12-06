/**
 * Stackra file contract:
 * Purpose: `NOT_FOUND_ROUTE_TEMPLATE`, the `app/routes/not-found.tsx` of a generated Fumadocs site: the 404 page.
 *          The page route renders it for `/404` (prerendered, then moved to `404.html` for the Worker) and so at every
 *          unknown path the client hydrates; the root error boundary renders it for a 404 met while navigating.
 * Boundary: a constant. A component module, not a route of its own (STA-3395): a `/404` route made the client at an
 *           unknown path hydrate a different route than the prerendered one.
 * Runtime: isomorphic
 * Governing contract: ADR 0514 (decision 1); STA-2026 (an unknown path answers the site's 404 page); STA-3395.
 */

/** The emitted `app/routes/not-found.tsx`. */
export const NOT_FOUND_ROUTE_TEMPLATE = `import { HomeLayout } from "fumadocs-ui/layouts/home";
import { Link } from "react-router";

import { baseOptions } from "../lib/layout";
import site from "../site.json";

export default function NotFound() {
  return (
    <HomeLayout {...baseOptions()}>
      <title>{"Page not found · " + site.name}</title>
      <div className="flex flex-1 flex-col items-center justify-center p-4 text-center">
        <h1 className="mb-2 text-xl font-bold">Page not found</h1>
        <p className="mb-4 text-fd-muted-foreground">This page moved or never existed. Try search.</p>
        <Link
          className="rounded-full bg-fd-primary px-4 py-2.5 text-sm font-medium text-fd-primary-foreground"
          to="/"
        >
          Back to the docs
        </Link>
      </div>
    </HomeLayout>
  );
}
`;
