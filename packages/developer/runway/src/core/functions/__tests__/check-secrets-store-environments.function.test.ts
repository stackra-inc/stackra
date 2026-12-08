/**
 * Stackra file contract:
 * Purpose: unit tests of `checkSecretsStoreEnvironments` (STA-3796): a production store name that carries another
 *          environment's marker (`billing_staging_stripe_key`) is a finding at the line that set it, suggesting the
 *          `{environment}` template; a `{environment}` name, a production override and a name whose marker is only part
 *          of a word pass; a root without production, a member production sends elsewhere and a target that does not
 *          parse are skipped.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 8); STA-3796.
 */
import { describe, expect, it } from "@stackra/testing";

import { checkSecretsStoreEnvironments } from "#core/functions/check-secrets-store-environments.function";
import type { RootRunway } from "#core/types/root-runway.type";

/** The path prefix of the `billing` member's store block. */
const AT = "targets.cloudflare-workers.members.billing.service.secretsStore";

/** A root whose `billing` Worker binds `store`, with `environments` (production on Workers by default). */
function rootWith(
  store: Record<string, unknown>,
  environments: Record<string, unknown> = {
    staging: { destinations: { services: "cloudflare-workers" } },
    production: { destinations: { services: "cloudflare-workers" } },
  },
): Pick<RootRunway, "environments" | "targets"> {
  return {
    environments,
    targets: {
      "cloudflare-workers": {
        members: {
          billing: {
            path: "services/billing",
            service: { secretsStore: { storeId: "BILLING_STORE_ID", ...store } },
          },
        },
      },
    },
  } as unknown as Pick<RootRunway, "environments" | "targets">;
}

describe(checkSecretsStoreEnvironments, () => {
  /** The reported case: one map written for staging would be bound by production too. */
  it("fails a production name that names staging, at its line, with the template to write", () => {
    const issues = checkSecretsStoreEnvironments(
      rootWith({
        secrets: { STRIPE_KEY: "billing_staging_stripe_key", OPS: "ops_staff_emails" },
      }),
    );
    expect(issues).toEqual([
      {
        path: `${AT}.secrets.STRIPE_KEY`,
        message:
          'production would bind "billing_staging_stripe_key", which names staging: write "billing_{environment}_stripe_key" or set secretsStore.environments.production.secrets.STRIPE_KEY',
      },
    ]);
  });

  it("fails a production override that names another environment, at the override's line", () => {
    const issues = checkSecretsStoreEnvironments(
      rootWith({
        secrets: { STRIPE_KEY: "billing_{environment}_stripe_key" },
        environments: { production: { secrets: { STRIPE_KEY: "preview_stripe_key" } } },
      }),
    );
    expect(issues.map((issue) => issue.path)).toEqual([
      `${AT}.environments.production.secrets.STRIPE_KEY`,
    ]);
    expect(issues[0]?.message).toContain("which names preview");
  });

  it("passes a {environment} name, a production override and a marker inside a word", () => {
    expect(
      checkSecretsStoreEnvironments(
        rootWith({
          secrets: {
            STRIPE_KEY: "billing_{environment}_stripe_key",
            OPS: "billing_staging_ops",
            DEVICE: "device_key",
            STAGED: "stagingarea_key",
          },
          environments: { production: { secrets: { OPS: "billing_production_ops" } } },
        }),
      ),
    ).toEqual([]);
  });

  it("skips a root without production, a member production sends elsewhere and a broken target", () => {
    const staged = { secrets: { STRIPE_KEY: "billing_staging_stripe_key" } };
    expect(
      checkSecretsStoreEnvironments(
        rootWith(staged, { staging: { destinations: { services: "cloudflare-workers" } } }),
      ),
    ).toEqual([]);
    expect(
      checkSecretsStoreEnvironments(
        rootWith(staged, { production: { destinations: { services: "aws-ecs" } } }),
      ),
    ).toEqual([]);
    expect(
      checkSecretsStoreEnvironments(rootWith({ secrets: { STRIPE_KEY: "Bad.Name" } })),
    ).toEqual([]);
  });

  /** A root that declares no environment at all is checked: production may still come from the hosting preset. */
  it("checks a root that declares no environment", () => {
    expect(
      checkSecretsStoreEnvironments(
        rootWith({ secrets: { STRIPE_KEY: "billing_dev_stripe_key" } }, {}),
      ).map((issue) => issue.path),
    ).toEqual([`${AT}.secrets.STRIPE_KEY`]);
  });
});
