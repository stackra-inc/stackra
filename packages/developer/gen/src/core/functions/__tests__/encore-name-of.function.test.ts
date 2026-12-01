/**
 * Stackra file contract:
 * Purpose: unit tests of `encoreNameOf`: the name a manifest's `encore.resources` records wins (locked or adopted);
 *          a manifest without the section, or without that resource, gets the derived name.
 * Boundary: test only; hand-built manifests.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294 (decisions 20 and 22); STA-2933.
 */
import type { StackraManifest } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { encoreNameOf } from "#core/functions/encore-name-of.function";

/** A service that adopted its database and topic names from an existing Encore app. */
const ADOPTED: StackraManifest = {
  member: "reports",
  package: "@acme/service-reports",
  version: "0.1.0",
  encore: {
    resources: [
      { kind: "database", subject: "database", name: "reports_db", adopted: true },
      {
        kind: "topic",
        subject: "reports.digest.requested.v1",
        name: "report-digest-requested",
        class: "DigestRequested",
        adopted: true,
      },
    ],
  },
};

describe("encoreNameOf", () => {
  it("returns the recorded name", () => {
    expect(encoreNameOf(ADOPTED, "database", "database")).toBe("reports_db");
    expect(encoreNameOf(ADOPTED, "topic", "reports.digest.requested.v1")).toBe(
      "report-digest-requested",
    );
  });

  it("derives the name of a resource the section does not record", () => {
    expect(encoreNameOf(ADOPTED, "service", "service")).toBe("reports");
    // The same subject of another kind is another resource.
    expect(encoreNameOf(ADOPTED, "subscription", "reports.digest.requested.v1")).toBe(
      "reports-reports-digest-requested-v1",
    );
    const bare: StackraManifest = {
      member: "reports",
      package: "@acme/service-reports",
      version: "0.1.0",
    };
    expect(encoreNameOf(bare, "database", "database")).toBe("reports");
  });
});
