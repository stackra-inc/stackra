/**
 * Stackra file contract:
 * Purpose: unit tests of `composeSecretNamesOf` (STA-3273): Runway's three database names come first when the group
 *          has a database, then the members' declared names sorted and each once; without a database only the
 *          members' names; a member that declares one of Runway's names does not list it twice.
 * Boundary: test only; pure input.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0296 (decision 1); the 2026-12-04 loop 1 plan, step 10.
 */
import { describe, expect, it } from "@stackra/testing";

import { COMPOSE_FACTS } from "#core/functions/__tests__/fixtures/compose-facts.fixture";
import { composeSecretNamesOf } from "#core/functions/compose-secret-names-of.function";

describe("composeSecretNamesOf", () => {
  it("lists Runway's database names, then the declared names sorted and once each", () => {
    expect(
      composeSecretNamesOf(COMPOSE_FACTS, ["ZETA_KEY", "STACKRA_AUTH_SIGNING_KEY", "ZETA_KEY"]),
    ).toEqual([
      "STACKRA_DB_ADMIN_PASSWORD",
      "STACKRA_DB_APP_PASSWORD",
      "STACKRA_AUTH_SIGNING_KEY",
      "ZETA_KEY",
    ]);
  });

  it("lists only the declared names without a database, and never one of Runway's twice", () => {
    expect(composeSecretNamesOf({ databases: [] }, ["B_KEY", "A_KEY"])).toEqual(["A_KEY", "B_KEY"]);
    expect(composeSecretNamesOf(COMPOSE_FACTS, ["STACKRA_DB_APP_PASSWORD"])).toHaveLength(2);
    // the migration role's password is made for each up, never kept in the file (round 7)
    expect(composeSecretNamesOf(COMPOSE_FACTS, [])).not.toContain("STACKRA_DB_MIGRATOR_PASSWORD");
  });
});
