/**
 * Stackra file contract:
 * Purpose: `LandingHeader`, the landing site's header: the site's name linking home, and the links the bundles
 *          registered, ordered (`orderLinks`). A path on the site moves with the router (no reload); an absolute URL
 *          (the app's console, another site) is a plain link.
 * Boundary: renders only. Free components only (ADR 0469): `@stackra/ui` and the router. Layout reads the logical
 *           direction, so an Arabic page mirrors with no extra code.
 * Runtime: browser
 * Governing contract: ADR 0436 (amendment of 2026-12-08); ADR 0317 (the shell pieces); WCAG 2.2 SC 1.3.1 and 2.4.8.
 */
import { AppHeader, Cluster, Link } from "@stackra/ui/react";
import type { ReactElement } from "react";
import { NavLink } from "react-router";

import { orderLinks } from "#src/functions/order-links.function";

import type { LandingHeaderProps } from "./landing-header.props";

/** An absolute URL, which leaves the site. */
const ABSOLUTE = /^[a-z][a-z0-9+.-]*:/i;

/** The landing site's header. */
export function LandingHeader({ title, links, label }: LandingHeaderProps): ReactElement {
  return (
    <AppHeader
      title={
        <NavLink to="/" className="font-semibold">
          {title}
        </NavLink>
      }
      endContent={
        links.length === 0 ? undefined : (
          <nav aria-label={label}>
            <Cluster gap="md" align="center">
              {orderLinks(links).map((link) =>
                ABSOLUTE.test(link.href) ? (
                  <Link key={link.href} href={link.href}>
                    {link.label}
                  </Link>
                ) : (
                  <NavLink
                    key={link.href}
                    to={link.href}
                    className={({ isActive }) =>
                      `text-sm ${isActive ? "font-medium" : "text-muted"}`
                    }
                  >
                    {link.label}
                  </NavLink>
                ),
              )}
            </Cluster>
          </nav>
        )
      }
    />
  );
}
