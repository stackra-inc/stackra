/**
 * Stackra file contract:
 * Purpose: `LandingLayout`, the landing shell's chrome around every route: the design system provider in the
 *          record's default locale (its direction follows the language, so an Arabic page is right to left), the
 *          header with the bundles' links, a notice for each bundle that failed to load, and the routed page.
 * Boundary: renders only; the pages, sections and links are the bundles'. Free components only (ADR 0469):
 *           `@stackra/ui` and the router. No sign-in and no session: a landing site is public.
 * Runtime: browser
 * Governing contract: ADR 0436 (decisions 1 and 4, amendment of 2026-12-08); ADR 0317 (the shell pieces); ADR 0469.
 */
import { Alert, DesignSystemProvider } from "@stackra/ui/react";
import type { ReactElement } from "react";
import { Outlet } from "react-router";

import { LandingHeader } from "#src/components/landing-header";

import type { LandingLayoutProps } from "./landing-layout.props";

/** The landing chrome around the routed page. */
export function LandingLayout({ record, nav, failed, messages }: LandingLayoutProps): ReactElement {
  return (
    <DesignSystemProvider defaultColorScheme="system" defaultLocale={record.locales.default}>
      <div className="flex min-h-dvh flex-col">
        <LandingHeader title={record.product} links={nav} label={messages.navigation} />
        <main className="flex-1">
          {failed.map((url) => (
            <Alert key={url} tone="danger" title={messages.failedTitle} description={url} />
          ))}
          <Outlet />
        </main>
      </div>
    </DesignSystemProvider>
  );
}
