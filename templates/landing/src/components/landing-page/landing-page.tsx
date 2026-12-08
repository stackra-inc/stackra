/**
 * Stackra file contract:
 * Purpose: `LandingPage`, what the landing shell draws at a path no bundle route took: the path's experience document
 *          (the edge's, else the one a bundle gave, `documentFor`), then, on the home page only, the sections the
 *          bundles added, in order (`orderSections`). A path with neither shows a not-found state with a link home.
 * Boundary: renders only, inside the providers `main.tsx` sets up (the container that binds the renderer, i18n and
 *           the design system). A document that fails to render shows a notice on its own page only (the boundary is
 *           keyed by path). Free components only (ADR 0469).
 * Runtime: browser
 * Governing contract: ADR 0440 (decisions 3, 4 and 5); ADR 0436 (amendment of 2026-12-08).
 */
import { DocumentRenderer } from "@stackra/experience/react";
import { EmptyState, Stack } from "@stackra/ui/react";
import type { ReactElement } from "react";
import { NavLink, useLocation } from "react-router";

import { DocumentBoundary } from "#src/components/document-boundary";
import { documentFor } from "#src/functions/document-for.function";
import { orderSections } from "#src/functions/order-sections.function";
import { pathKey } from "#src/functions/path-key.function";

import type { LandingPageProps } from "./landing-page.props";

/** The page at the current path. */
export function LandingPage({ edge, pages, sections, messages }: LandingPageProps): ReactElement {
  const { pathname } = useLocation();
  const document = documentFor(pathname, edge, pages);
  // The page's key: the home test, and the document boundary's key, so a document that failed on one page does not
  // leave its notice on the next (the boundary's `failed` state is per page; a new path mounts a fresh boundary).
  const path = pathKey(pathname);
  const home = path === "/";
  const drawn = home ? orderSections(sections) : [];
  if (document === undefined && drawn.length === 0)
    return (
      <EmptyState
        title={messages.notFoundTitle}
        description={messages.notFoundDescription}
        headingLevel={1}
        actions={<NavLink to="/">{messages.home}</NavLink>}
      />
    );
  return (
    <Stack gap="xl">
      {document === undefined ? null : (
        <DocumentBoundary key={path} failedTitle={messages.failedTitle}>
          <DocumentRenderer document={document} />
        </DocumentBoundary>
      )}
      {drawn.map((section) => (
        <section key={section.key} data-section={section.key}>
          {section.element}
        </section>
      ))}
    </Stack>
  );
}
