/**
 * Stackra file contract:
 * Purpose: unit tests of `RequirementCheckService`: each checker key reaches its port and outcome, every store of the
 *          requirement is checked, an unset platform team list and an unknown checker fail closed, and the seller
 *          check reads the legal name from the named attested answer.
 * Boundary: test only; the testing fakes for the probe and the listing source, fake settings.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0545 (decision 6); STA-3735.
 */
import { fakeSettings } from "@stackra/settings/testing";
import { describe, expect, it } from "@stackra/testing";

import type { RequirementDefinition } from "#contracts/types/requirement-definition.type";
import { RequirementsSettings } from "#node/requirements.settings";
import { RequirementCheckService } from "#node/services/requirement-check.service";
import { StoreConnectionProbeFake } from "#testing/store-connection-probe.fake";
import { StoreListingSourceFake } from "#testing/store-listing-source.fake";

const SCOPE = "scp_01jab3k4m5n6p7q8r9s0t1v2a1";
const working = { connected: true, working: true, teamId: "ACME000001", accountName: "Acme" };

/** A definition checked by `checker` on `stores`. */
const automatic = (
  checker: string,
  stores: RequirementDefinition["stores"] = ["app_store"],
  legalNameFrom: string | null = null,
) =>
  ({
    id: "x",
    stores,
    check: { kind: "automatic", checker, legalNameFrom },
  }) as unknown as RequirementDefinition;

/** The service over the fakes, with `platformTeamIds`. */
const service = (
  probe: StoreConnectionProbeFake,
  listings = new StoreListingSourceFake(),
  platformTeamIds = ["FIGENTRA01"],
  platformLegalNames = ["Figentra Ltd"],
) =>
  new RequirementCheckService(
    probe,
    listings,
    fakeSettings([[RequirementsSettings, { platformTeamIds, platformLegalNames }]]),
  );

describe("RequirementCheckService", () => {
  it("checks the connection on every store the requirement lists", async () => {
    const probe = new StoreConnectionProbeFake().set(SCOPE, "app_store", working);
    const both = automatic("store_connection", ["app_store", "google_play"]);
    expect((await service(probe).run(both, SCOPE, new Map())).code).toBe("connection_missing");
    probe.set(SCOPE, "google_play", working);
    expect((await service(probe).run(both, SCOPE, new Map())).passed).toBe(true);
  });

  it("refuses the platform's team, and fails closed with no platform team configured", async () => {
    const probe = new StoreConnectionProbeFake().set(SCOPE, "app_store", {
      ...working,
      teamId: "FIGENTRA01",
    });
    expect((await service(probe).run(automatic("team_not_platform"), SCOPE, new Map())).code).toBe(
      "team_is_platform",
    );
    expect(
      (await service(probe, undefined, []).run(automatic("team_not_platform"), SCOPE, new Map()))
        .code,
    ).toBe("platform_team_unset");
  });

  it("reads the legal name from the named answer for the seller check", async () => {
    const listings = new StoreListingSourceFake().set(SCOPE, "app_store", {
      seller: "Acme Ltd",
      copyrightHolder: "© 2026 Acme Ltd",
    });
    const seller = automatic("listing_names_member", ["app_store"], "apple_org_enrolment");
    const check = service(new StoreConnectionProbeFake(), listings);
    expect(
      (await check.run(seller, SCOPE, new Map([["apple_org_enrolment", "Acme Ltd"]]))).passed,
    ).toBe(true);
    expect((await check.run(seller, SCOPE, new Map())).code).toBe("legal_name_missing");
  });

  it("refuses the platform's own legal name and fails closed with none configured", async () => {
    const seller = automatic("listing_names_member", ["app_store"], "apple_org_enrolment");
    const own = new StoreListingSourceFake().set(SCOPE, "app_store", {
      seller: "Figentra Ltd",
      copyrightHolder: "© 2026 Figentra Ltd",
    });
    const answers = new Map([["apple_org_enrolment", "FIGENTRA LTD."]]);
    expect(
      (await service(new StoreConnectionProbeFake(), own).run(seller, SCOPE, answers)).code,
    ).toBe("seller_is_platform");
    const check = service(new StoreConnectionProbeFake(), own, ["FIGENTRA01"], []);
    expect((await check.run(seller, SCOPE, answers)).code).toBe("platform_names_unset");
  });

  it("fails an unknown checker and an attested requirement", async () => {
    const probe = new StoreConnectionProbeFake();
    expect((await service(probe).run(automatic("made_up"), SCOPE, new Map())).code).toBe(
      "checker_unknown",
    );
    const attested = {
      id: "y",
      stores: ["app_store"],
      check: { kind: "attested" },
    } as unknown as RequirementDefinition;
    expect((await service(probe).run(attested, SCOPE, new Map())).passed).toBe(false);
  });
});
