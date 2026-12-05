/**
 * Stackra file contract:
 * Purpose: `ShellNav`, the console's navigation drawn from the links the bundles registered (one per resource list
 *          page, from gen's surface bundle): ungrouped links first, then each group under its name, each list ordered
 *          by `order` and then by label, the current page marked for assistive technology.
 * Boundary: renders only, with the router's `NavLink`, so moving between pages never reloads the shell. Free
 *           components only (ADR 0469). Grouping and ordering are configuration the resources declare, never code here.
 * Runtime: browser
 * Governing contract: ADR 0436 (amendment of 2026-12-04, decision 3); ADR 0164; WCAG 2.2 SC 1.3.1 and 2.4.8.
 */
import type { ReactElement } from "react";
import { NavLink } from "react-router";

import { groupNavEntries } from "#src/functions/group-nav-entries.function";

import type { ShellNavProps } from "./shell-nav.props";

/** The console navigation. */
export function ShellNav({ entries }: ShellNavProps): ReactElement {
  return (
    <nav aria-label="Console" className="flex flex-col gap-4 p-3">
      {groupNavEntries(entries).map(({ group, links }) => (
        <section key={group ?? ""} aria-label={group}>
          {group === undefined ? null : (
            <h2 className="px-2 pb-1 text-xs font-medium text-muted">{group}</h2>
          )}
          <ul className="flex flex-col gap-0.5">
            {links.map((link) => (
              <li key={link.path}>
                <NavLink
                  to={link.path}
                  className={({ isActive }) =>
                    `block rounded-md px-2 py-1.5 text-sm ${isActive ? "bg-default font-medium" : "hover:bg-default"}`
                  }
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </nav>
  );
}
