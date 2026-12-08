/**
 * Stackra file contract:
 * Purpose: unit tests of `wfpScriptIdsOf`: a `$NAME` id is read from the job's environment and a literal is kept; the
 *          script template renders `{app}`, `{tenant}` and `{environment}`; an unset or malformed id, a `{tenant}`
 *          with no tenant id and a rendered name Cloudflare would refuse are refused naming the env var, never a value;
 *          and a lenient render (a plan) keeps an unset `$NAME` as it is.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (amendment of 2026-12-08); ADR 0173.
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { wfpScriptIdsOf } from "#core/functions/wfp-script-ids-of.function";

import { WFP, WFP_ENV } from "./fixtures/worker-bundle.fixture";

/** The ids with only the tenant set: the app id is unset. */
const unset = (): unknown => wfpScriptIdsOf(WFP, { STACKRA_TENANT_ID: "acme" }, "production");

describe("wfpScriptIdsOf", () => {
  it("reads $NAME ids from the environment and renders the script name", () => {
    expect(wfpScriptIdsOf(WFP, WFP_ENV, "production")).toEqual({
      app: "shop-42",
      scope: "acme",
      script: "acme-shop-42-production",
    });
    expect(
      wfpScriptIdsOf({ ids: { app: "notes" }, script: "{app}-{environment}" }, {}, "staging"),
    ).toEqual({
      app: "notes",
      script: "notes-staging",
    });
  });

  it("refuses an unset or malformed id and a {tenant} with no tenant, naming the variable", () => {
    expect(unset).toThrow(RunwayInvalidError);
    expect(unset).toThrow(/Set STACKRA_APP_ID/);
    expect(() =>
      wfpScriptIdsOf(WFP, { ...WFP_ENV, STACKRA_APP_ID: "Not An Id" }, "production"),
    ).toThrow(/STACKRA_APP_ID does not hold a lower-case id/);
    expect(() =>
      wfpScriptIdsOf({ ids: { app: "notes" }, script: "{tenant}-{app}" }, {}, "production"),
    ).toThrow(/set ids.tenant/);
    expect(() =>
      wfpScriptIdsOf(
        { ids: { app: "a".repeat(60) }, script: "{app}-{environment}" },
        {},
        "production",
      ),
    ).toThrow(/is not a Workers script name/);
  });

  it("keeps an unset $NAME as it is when lenient", () => {
    expect(wfpScriptIdsOf(WFP, {}, "production", true).script).toBe(
      "$STACKRA_TENANT_ID-$STACKRA_APP_ID-production",
    );
  });
});
