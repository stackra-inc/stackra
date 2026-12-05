/**
 * Stackra file contract:
 * Purpose: `ShellLayout`, the console shell's chrome around every route: the design system provider in the record's
 *          default locale, the app shell with its header (the app key until the tenant's logo and name come from the
 *          API after sign-in) and the navigation drawn from the registered resources (neither in a preset with the
 *          minimal chrome, such as a portal), a notice for each bundle that failed to load, and the routed page, or
 *          the sign-in slot's page while the tab is signed out and a bundle filled the slot.
 * Boundary: renders only; the routes, the links and the sign-in page are the bundles'. Free components only
 *           (ADR 0469): `@stackra/ui` and the router.
 * Runtime: browser
 * Governing contract: ADR 0436 (decisions 1 and 4, amendment of 2026-12-04, decisions 3 and 7); ADR 0317 (the shell
 *                     pieces); ADR 0469.
 */
import { Alert, AppHeader, AppShell, DesignSystemProvider } from "@stackra/ui/react";
import type { ReactElement } from "react";
import { Outlet } from "react-router";

import { presetOf } from "#src/boot/preset-of.function";
import { ShellNav } from "#src/components/shell-nav";

import type { ShellLayoutProps } from "./shell-layout.props";

/** The console chrome around the routed page. */
export function ShellLayout({
  record,
  nav,
  signIn,
  session,
  failed,
}: ShellLayoutProps): ReactElement {
  const full = presetOf(record).chrome === "full";
  // The slot only takes over when a bundle filled it: with no sign-in page the API's own refusals show instead.
  const signedOut = signIn !== undefined && session.token === undefined;
  return (
    <DesignSystemProvider defaultColorScheme="system" defaultLocale={record.locales.default}>
      <AppShell
        header={full ? <AppHeader title={record.product} /> : undefined}
        sidebar={full && nav.length > 0 && !signedOut ? <ShellNav entries={nav} /> : undefined}
      >
        {failed.map((url) => (
          <Alert
            key={url}
            tone="danger"
            title="A part of this console did not load"
            description={url}
          />
        ))}
        {signedOut ? signIn : <Outlet />}
      </AppShell>
    </DesignSystemProvider>
  );
}
