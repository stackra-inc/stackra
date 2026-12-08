/**
 * Stackra file contract:
 * Purpose: unit tests of `wfpSecretNamesOf`: the services' secrets less those moved to the Secrets Store, the outbound
 *          token under its binding and the tick bearer only when the bundle runs a cron, sorted by binding.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (amendment of 2026-12-08); ADR 0173.
 */
import { describe, expect, it } from "@stackra/testing";

import { CLOUDFLARE_WFP_SETTINGS_SCHEMA } from "#core/constants/cloudflare-wfp-settings-schema.constant";
import { wfpSecretNamesOf } from "#core/functions/wfp-secret-names-of.function";

import { BUNDLE, WFP, WFP_INPUT } from "./fixtures/worker-bundle.fixture";

describe("wfpSecretNamesOf", () => {
  it("names every secret binding with the variable its value is read from", () => {
    expect(wfpSecretNamesOf(BUNDLE, WFP)).toEqual({
      APP_SERVICES_TOKEN: "TANEL_APP_TOKEN",
      BILLING_WEBHOOK_KEY: "BILLING_WEBHOOK_KEY",
      ORDERS_SIGNING_KEY: "ORDERS_SIGNING_KEY",
      STACKRA_TICK_KEY: "STACKRA_TICK_KEY",
    });
    expect(Object.keys(wfpSecretNamesOf(BUNDLE, WFP))).toEqual([
      "APP_SERVICES_TOKEN",
      "BILLING_WEBHOOK_KEY",
      "ORDERS_SIGNING_KEY",
      "STACKRA_TICK_KEY",
    ]);
  });

  it("leaves out a Secrets Store secret and the tick bearer of a bundle without crons", () => {
    const stored = CLOUDFLARE_WFP_SETTINGS_SCHEMA.parse({
      ...WFP_INPUT,
      outbound: undefined,
      service: {
        ...WFP_INPUT.service,
        secretsStore: { storeId: "SHOP_STORE_ID", secrets: { ORDERS_SIGNING_KEY: "orders_key" } },
      },
    });
    expect(wfpSecretNamesOf({ secrets: BUNDLE.secrets, crons: [] }, stored)).toEqual({
      BILLING_WEBHOOK_KEY: "BILLING_WEBHOOK_KEY",
    });
  });
});
