/**
 * Stackra file contract:
 * Purpose: proves `groupNavEntries` puts ungrouped links first and the groups in first-seen order, orders each list by
 *          `order` then label (no order last), and keeps the first link of a path registered twice.
 * Boundary: the function alone.
 * Runtime: browser (vitest, jsdom)
 * Governing contract: ADR 0436 (amendment of 2026-12-04, decision 3); ADR 0022 (test placement).
 */
import { describe, expect, it } from "vitest";

import { groupNavEntries } from "../group-nav-entries.function";

describe("groupNavEntries", () => {
  it("groups, orders and drops repeated paths", () => {
    expect(
      groupNavEntries([
        { label: "Tags", path: "/notes/tags", group: "Notes" },
        { label: "Zones", path: "/zones" },
        { label: "Notes", path: "/notes/notes", group: "Notes", order: 1 },
        { label: "Accounts", path: "/accounts" },
        { label: "Users", path: "/iam/users", group: "Access" },
        { label: "Zones again", path: "/zones" },
      ]),
    ).toEqual([
      {
        group: undefined,
        links: [
          { label: "Accounts", path: "/accounts" },
          { label: "Zones", path: "/zones" },
        ],
      },
      {
        group: "Notes",
        links: [
          { label: "Notes", path: "/notes/notes", group: "Notes", order: 1 },
          { label: "Tags", path: "/notes/tags", group: "Notes" },
        ],
      },
      { group: "Access", links: [{ label: "Users", path: "/iam/users", group: "Access" }] },
    ]);
  });
});
