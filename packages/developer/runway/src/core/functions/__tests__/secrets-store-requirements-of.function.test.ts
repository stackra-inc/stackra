/**
 * Stackra file contract:
 * Purpose: unit tests of `secretsStoreRequirementsOf`: every Worker member's `service.secretsStore.secrets` becomes
 *          one requirement (member, binding, store name), sorted; a root with no Workers target, or a target that
 *          does not parse, requires nothing. Per environment (STA-3796): a plain map gives one row per binding with no
 *          environment; a `{environment}` name or an override gives one row per deployed environment the root
 *          declares (staging and production when it declares none), the same name once; `environment` resolves for
 *          that environment alone.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 8); STA-3698; STA-3796.
 */
import { describe, expect, it } from "@stackra/testing";

import { secretsStoreRequirementsOf } from "#core/functions/secrets-store-requirements-of.function";

/** A Workers member with a `service` block that moves `secrets` to the store. */
function member(path: string, secrets: Record<string, string>) {
  return {
    path,
    smoke: [{ url: "https://example.test/health" }],
    service: { secretsStore: { storeId: "STORE_ID", secrets } },
  };
}

describe(secretsStoreRequirementsOf, () => {
  /** Two members, two secrets each order-scrambled: sorted by member then binding. */
  it("lists every bound store secret, sorted by member then binding", () => {
    const required = secretsStoreRequirementsOf({
      targets: {
        "cloudflare-workers": {
          members: {
            platform: member("workers/platform", {
              REVIEW_SIGNIN_CODE: "agentic_review_signin_code",
              OPS_STAFF_EMAILS: "agentic_ops_staff_emails",
            }),
            api: member("services/api", { NOTES_KEY: "notes_key" }),
          },
        },
      },
    });
    expect(required).toEqual([
      { member: "api", binding: "NOTES_KEY", name: "notes_key" },
      { member: "platform", binding: "OPS_STAFF_EMAILS", name: "agentic_ops_staff_emails" },
      { member: "platform", binding: "REVIEW_SIGNIN_CODE", name: "agentic_review_signin_code" },
    ]);
  });

  /** No Workers target, or one whose store name breaks the rule (validate reports it): nothing required here. */
  it("requires nothing without a Workers target or with a target that does not parse", () => {
    expect(secretsStoreRequirementsOf({})).toEqual([]);
    expect(
      secretsStoreRequirementsOf({
        targets: {
          "cloudflare-workers": {
            members: { platform: member("workers/platform", { OPS: "ops_staff_emails." }) },
          },
        },
      }),
    ).toEqual([]);
  });

  /** A per-environment map: every deployed environment's own name is required, the shared ones once. */
  it("requires each deployed environment's name when the names vary", () => {
    const store = {
      path: "services/billing",
      service: {
        secretsStore: {
          storeId: "STORE_ID",
          secrets: { STRIPE_KEY: "billing_{environment}_stripe_key", OPS: "ops_staff_emails" },
          environments: { production: { secrets: { OPS: "ops_staff_emails_live" } } },
        },
      },
    };
    const targets = { "cloudflare-workers": { members: { billing: store } } };
    // No environment declared: staging and production.
    expect(secretsStoreRequirementsOf({ targets })).toEqual([
      { member: "billing", binding: "OPS", name: "ops_staff_emails", environment: "staging" },
      {
        member: "billing",
        binding: "OPS",
        name: "ops_staff_emails_live",
        environment: "production",
      },
      {
        member: "billing",
        binding: "STRIPE_KEY",
        name: "billing_staging_stripe_key",
        environment: "staging",
      },
      {
        member: "billing",
        binding: "STRIPE_KEY",
        name: "billing_production_stripe_key",
        environment: "production",
      },
    ]);
    // The environments the root declares (dev binds no store); one asked for, that one alone.
    const declared = secretsStoreRequirementsOf({
      targets,
      environments: { dev: {}, preview: {}, production: {} },
    });
    expect(declared.map((row) => row.environment)).toEqual([
      "preview",
      "production",
      "preview",
      "production",
    ]);
    expect(secretsStoreRequirementsOf({ targets }, "production")).toEqual([
      {
        member: "billing",
        binding: "OPS",
        name: "ops_staff_emails_live",
        environment: "production",
      },
      {
        member: "billing",
        binding: "STRIPE_KEY",
        name: "billing_production_stripe_key",
        environment: "production",
      },
    ]);
  });
});
