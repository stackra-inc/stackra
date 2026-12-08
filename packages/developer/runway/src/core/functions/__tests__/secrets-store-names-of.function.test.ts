/**
 * Stackra file contract:
 * Purpose: unit tests of `secretsStoreNamesOf` (STA-3796): a map with no placeholder and no override resolves to
 *          itself in every environment (today's maps keep working); `{environment}` is replaced by the environment;
 *          an environment's override wins for its bindings alone and its path names the override; a placeholder with
 *          no environment and a rendered name that breaks the store's rule are refused together, naming each path;
 *          the schema refuses an override of a binding the shared map lacks, an unknown environment and any other
 *          placeholder.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 8); STA-3796.
 */
import { describe, expect, it } from "@stackra/testing";

import { WORKER_SERVICE_SETTINGS_SCHEMA } from "#core/constants/worker-service-settings-schema.constant";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { secretsStoreNamesOf } from "#core/functions/secrets-store-names-of.function";

/** The path prefix of the `billing` member's store block. */
const AT = "targets.cloudflare-workers.members.billing.service.secretsStore";

/** The parsed store block of `input`, through the schema as runway.yaml is read. */
function storeOf(input: Record<string, unknown>) {
  const store = WORKER_SERVICE_SETTINGS_SCHEMA.parse({
    secretsStore: { storeId: "BILLING_STORE_ID", ...input },
  }).secretsStore;
  if (store === undefined) throw new Error("expected a store block");
  return store;
}

describe(secretsStoreNamesOf, () => {
  /** Backward compatible: a per-member map binds the same names everywhere, with no environment needed. */
  it("resolves a plain map to itself in every environment", () => {
    const store = storeOf({ secrets: { OPS_STAFF_EMAILS: "ops_staff_emails" } });
    const expected = [
      {
        binding: "OPS_STAFF_EMAILS",
        name: "ops_staff_emails",
        path: `${AT}.secrets.OPS_STAFF_EMAILS`,
      },
    ];
    expect(secretsStoreNamesOf(store, "staging", "billing")).toEqual(expected);
    expect(secretsStoreNamesOf(store, "production", "billing")).toEqual(expected);
    expect(secretsStoreNamesOf(store, undefined, "billing")).toEqual(expected);
  });

  it("replaces {environment} with the deploy's environment", () => {
    const store = storeOf({ secrets: { STRIPE_KEY: "billing_{environment}_stripe_key" } });
    expect(secretsStoreNamesOf(store, "staging", "billing")[0]?.name).toBe(
      "billing_staging_stripe_key",
    );
    expect(secretsStoreNamesOf(store, "production", "billing")[0]?.name).toBe(
      "billing_production_stripe_key",
    );
  });

  /** An override renames its bindings in its environment only; the others keep the shared map. */
  it("applies an environment's override to its bindings alone, naming the override's path", () => {
    const store = storeOf({
      secrets: { STRIPE_KEY: "billing_staging_stripe_key", OPS: "ops_staff_emails" },
      environments: { production: { secrets: { STRIPE_KEY: "billing_live_stripe_key" } } },
    });
    expect(secretsStoreNamesOf(store, "production", "billing")).toEqual([
      {
        binding: "STRIPE_KEY",
        name: "billing_live_stripe_key",
        path: `${AT}.environments.production.secrets.STRIPE_KEY`,
      },
      { binding: "OPS", name: "ops_staff_emails", path: `${AT}.secrets.OPS` },
    ]);
    expect(secretsStoreNamesOf(store, "staging", "billing")[0]?.name).toBe(
      "billing_staging_stripe_key",
    );
  });

  it("refuses an unrenderable placeholder and a name that breaks the rule, together", () => {
    const store = storeOf({
      secrets: { STRIPE_KEY: "billing_{environment}_stripe_key", OPS: "ops_{environment}" },
    });
    expect(() => secretsStoreNamesOf(store, undefined, "billing")).toThrow(RunwayInvalidError);
    try {
      // `load-test` is no runway environment, but a caller could pass it: its dash breaks the store's rule.
      secretsStoreNamesOf(store, "load-test", "billing");
      throw new Error("expected a refusal");
    } catch (error) {
      if (!(error instanceof RunwayInvalidError)) throw error;
      expect(error.issues.map((issue) => issue.path)).toEqual([
        `${AT}.secrets.STRIPE_KEY`,
        `${AT}.secrets.OPS`,
      ]);
      expect(error.message).toContain("billing_load-test_stripe_key");
    }
  });
});

describe("WORKER_SERVICE_SETTINGS_SCHEMA secretsStore (STA-3796)", () => {
  /** A misspelt environment key (`prod`) fails the schema, as the root runway's environments do. */
  it("refuses an override under an environment Runway does not know", () => {
    const parsed = WORKER_SERVICE_SETTINGS_SCHEMA.safeParse({
      secretsStore: {
        storeId: "BILLING_STORE_ID",
        secrets: { STRIPE_KEY: "billing_{environment}_stripe_key" },
        environments: { prod: { secrets: { STRIPE_KEY: "stripe_key" } } },
      },
    });
    expect(parsed.success).toBe(false);
    const paths = parsed.error?.issues.map((issue) => issue.path.join(".")) ?? [];
    expect(paths.some((path) => path.startsWith("secretsStore.environments"))).toBe(true);
    expect(JSON.stringify(parsed.error?.issues)).toContain("prod");
  });

  it("refuses an override that names a binding the shared map lacks", () => {
    const parsed = WORKER_SERVICE_SETTINGS_SCHEMA.safeParse({
      secretsStore: {
        storeId: "BILLING_STORE_ID",
        secrets: { STRIPE_KEY: "billing_{environment}_stripe_key" },
        environments: { production: { secrets: { OTHER_KEY: "other_key" } } },
      },
    });
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0]?.path.join(".")).toBe(
      "secretsStore.environments.production.secrets.OTHER_KEY",
    );
    expect(parsed.error?.issues[0]?.message).toContain("secretsStore.secrets binds no OTHER_KEY");
  });

  it("refuses a placeholder other than {environment}", () => {
    const parsed = WORKER_SERVICE_SETTINGS_SCHEMA.safeParse({
      secretsStore: {
        storeId: "BILLING_STORE_ID",
        secrets: { STRIPE_KEY: "billing_{member}_key" },
      },
    });
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0]?.message).toContain("^[a-z0-9_]+$");
  });
});
