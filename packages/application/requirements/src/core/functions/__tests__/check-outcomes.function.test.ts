/**
 * Stackra file contract:
 * Purpose: unit tests of the automatic check outcomes: `connectionOutcome`, `teamOutcome`, `sellerOutcome` and
 *          `sameLegalName`, each failing closed on anything unknown.
 * Boundary: test only; pure functions.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0545 (decision 6); STA-3735 ("checks where possible").
 */
import { describe, expect, it } from "@stackra/testing";

import { connectionOutcome } from "#core/functions/connection-outcome.function";
import { sameLegalName } from "#core/functions/same-legal-name.function";
import { sellerOutcome } from "#core/functions/seller-outcome.function";
import { teamOutcome } from "#core/functions/team-outcome.function";
import { catalogueTextIn } from "#core/functions/catalogue-text-in.function";

const working = { connected: true, working: true, teamId: "ACME123456", accountName: "Acme" };

describe("the automatic check outcomes", () => {
  it("tells a missing connection from a failing one, and passes a working one", () => {
    expect(connectionOutcome({ ...working, connected: false }).code).toBe("connection_missing");
    expect(connectionOutcome({ ...working, working: false }).code).toBe("connection_failing");
    expect(connectionOutcome(working)).toEqual({
      passed: true,
      code: "connection_ok",
      message: null,
    });
    expect(connectionOutcome({ ...working, connected: false }).message?.["ar"]).toBeTruthy();
  });

  it("refuses the platform's own team, an unknown team and a broken connection", () => {
    expect(teamOutcome({ ...working, teamId: "figentra01" }, ["FIGENTRA01"]).code).toBe(
      "team_is_platform",
    );
    expect(teamOutcome({ ...working, teamId: null }, ["FIGENTRA01"]).code).toBe("team_unknown");
    expect(teamOutcome({ ...working, working: false }, ["FIGENTRA01"]).code).toBe(
      "connection_failing",
    );
    expect(teamOutcome(working, ["FIGENTRA01"]).passed).toBe(true);
  });

  it("passes a listing naming the member as seller and copyright holder", () => {
    const listing = { seller: "ACME Trading, Ltd.", copyrightHolder: "© 2026 Acme Trading Ltd" };
    expect(sellerOutcome(listing, "Acme Trading Ltd", true).passed).toBe(true);
    expect(sellerOutcome({ ...listing, seller: "Figentra" }, "Acme Trading Ltd", true).code).toBe(
      "seller_mismatch",
    );
    expect(
      sellerOutcome({ ...listing, copyrightHolder: null }, "Acme Trading Ltd", true).code,
    ).toBe("seller_mismatch");
    expect(
      sellerOutcome({ ...listing, copyrightHolder: null }, "Acme Trading Ltd", false).passed,
    ).toBe(true);
    expect(sellerOutcome(null, "Acme Trading Ltd", true).code).toBe("listing_missing");
    expect(sellerOutcome(listing, null, true).code).toBe("legal_name_missing");
  });

  it("folds case, punctuation and copyright signs, in any script", () => {
    expect(sameLegalName("شركة أكمي", "شركة  أكمي", "equal")).toBe(true);
    expect(sameLegalName("Acme", "Acme Trading", "equal")).toBe(false);
    expect(sameLegalName("© Acme Trading Ltd 2026", "acme trading ltd", "contains")).toBe(true);
    expect(sameLegalName("Acme Trading Ltd", "", "equal")).toBe(false);
  });

  it("picks a text's locale, then its language, then English", () => {
    const text = { en: "Done", ar: "مكتمل" };
    expect(catalogueTextIn(text, "ar-EG")).toBe("مكتمل");
    expect(catalogueTextIn(text, "fr")).toBe("Done");
  });
});
