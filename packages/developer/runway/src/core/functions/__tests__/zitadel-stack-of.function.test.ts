/**
 * Stackra file contract:
 * Purpose: unit tests of `zitadelStackOf`, the `zitadel` Compose recipe (STA-3273): it fills one ZITADEL service on
 *          the Figentra Data database the stack names (the migrator's direct URL from the vault, every session as
 *          the owner role, the stack's vault folder beside those credentials), the domain, the tunnel route over
 *          HTTP/2, the health check and the bootstrap token output; it takes each override; and it refuses, at its
 *          path, a stack in more than one environment, a missing block, a database that is not a `figentra-data`
 *          resource, a database with no cluster for the environment, a migrator that cannot hold the pool, and an
 *          unpinned image.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3273.
 */
import { describe, expect, it } from "@stackra/testing";

import { ZITADEL_RECIPE } from "#core/constants/zitadel-recipe.constant";
import { zitadelStackOf } from "#core/functions/zitadel-stack-of.function";
import { zitadelRecipeRoot } from "#core/functions/__tests__/fixtures/zitadel-recipe-root.fixture";
import type { ZitadelRecipeFixture } from "#core/functions/__tests__/fixtures/zitadel-recipe-root.fixture";

/** The recipe's answer for the fixture after `change`. */
function recipeOf(change?: (fixture: ZitadelRecipeFixture) => void) {
  const root = zitadelRecipeRoot(change) as {
    resources: unknown;
    targets: { compose: { stacks: { identity: Record<string, unknown> } } };
  };
  return zitadelStackOf("identity", root.targets.compose.stacks.identity, root.resources);
}

/** The issues' paths for the fixture after `change`. */
const pathsOf = (change: (fixture: ZitadelRecipeFixture) => void): string[] =>
  recipeOf(change).issues.map(({ path }) => path);

/** The filled ZITADEL service. */
const serviceOf = (stack: Record<string, unknown> | undefined) =>
  (stack?.["services"] as Record<string, Record<string, unknown>> | undefined)?.["zitadel"];

describe("zitadelStackOf", () => {
  it("fills ZITADEL on the Figentra Data database, by name only", () => {
    const { stack, issues } = recipeOf();
    expect(issues).toEqual([]);
    expect(stack?.["vault"]).toEqual({
      project: "figentra-os",
      path: "/runtime/identity/db/migrator",
    });
    expect(serviceOf(stack)).toEqual({
      image: ZITADEL_RECIPE.image,
      command: ["start-from-setup", "--masterkeyFromEnv", "--tlsMode", "external"],
      environment: {
        ZITADEL_EXTERNALDOMAIN: "id.staging.example.com",
        ZITADEL_EXTERNALPORT: 443,
        ZITADEL_DATABASE_POSTGRES_MAXOPENCONNS: 10,
        ZITADEL_DATABASE_POSTGRES_MAXIDLECONNS: 5,
        PGOPTIONS: "-c role=zitadel_staging_owner",
        ZITADEL_FIRSTINSTANCE_PATPATH: "/machinekey/pat",
        ZITADEL_FIRSTINSTANCE_ORG_MACHINE_MACHINE_USERNAME: "runway-bootstrap",
        ZITADEL_FIRSTINSTANCE_ORG_MACHINE_MACHINE_NAME: "Runway bootstrap",
        ZITADEL_DEFAULTINSTANCE_FEATURES_LOGINV2_REQUIRED: false,
      },
      secrets: {
        ZITADEL_MASTERKEY: "ZITADEL_MASTERKEY",
        ZITADEL_DATABASE_POSTGRES_DSN: "ZITADEL_DB_MIGRATOR_URL",
      },
      volumes: ["machinekey:/machinekey"],
      healthcheck: {
        test: ["CMD", "/app/zitadel", "ready"],
        intervalSeconds: 10,
        timeoutSeconds: 5,
        retries: 30,
        startPeriodSeconds: 120,
      },
      networks: ["tunnel"],
      memory: "1g",
      user: "0",
    });
    expect(stack?.["outputs"]).toEqual({
      STACKRA_ZITADEL_BOOTSTRAP_TOKEN: { service: "zitadel", file: "/machinekey/pat" },
    });
    expect(stack?.["ingress"]).toEqual({
      hostname: "id.staging.example.com",
      service: "zitadel",
      port: 8080,
      protocol: "http2",
    });
    expect(stack?.["health"]).toEqual({ timeoutSeconds: 600 });
  });

  it("takes each override of the zitadel block and the stack's ingress network", () => {
    const image = `ghcr.io/zitadel/zitadel:v4.20.4@sha256:${"c".repeat(64)}`;
    const { stack } = recipeOf(({ stack: own }) => {
      Object.assign(own.zitadel, {
        image,
        maxOpenConnections: 20,
        network: "data",
        memory: "2g",
        loginV2: true,
        masterKey: "IDENTITY_MASTERKEY",
        bootstrapOutput: "IDENTITY_BOOTSTRAP_TOKEN",
      });
      own["ingress"] = { network: "edge" };
    });
    const service = serviceOf(stack);
    expect(service?.["image"]).toBe(image);
    expect(service?.["networks"]).toEqual(["edge", "data"]);
    expect(service?.["memory"]).toBe("2g");
    expect(service?.["environment"]).toMatchObject({
      ZITADEL_DATABASE_POSTGRES_MAXOPENCONNS: 20,
      ZITADEL_DATABASE_POSTGRES_MAXIDLECONNS: 10,
      ZITADEL_DEFAULTINSTANCE_FEATURES_LOGINV2_REQUIRED: true,
    });
    expect(service?.["secrets"]).toMatchObject({ ZITADEL_MASTERKEY: "IDENTITY_MASTERKEY" });
    expect(Object.keys(stack?.["outputs"] as object)).toEqual(["IDENTITY_BOOTSTRAP_TOKEN"]);
  });

  it("names the owner role from the database's own name template", () => {
    const { stack } = recipeOf(({ data }) => {
      data["nameTemplate"] = "{database}_{environment}_eu";
    });
    expect(serviceOf(stack)?.["environment"]).toMatchObject({
      PGOPTIONS: "-c role=zitadel_staging_eu_owner",
    });
  });

  it("refuses a recipe stack in more than one environment", () => {
    expect(
      pathsOf(({ stack }) => {
        stack["environments"] = ["staging", "production"];
      }),
    ).toEqual(["targets.compose.stacks.identity.environments"]);
  });

  it("refuses a stack without its zitadel block", () => {
    expect(
      pathsOf(({ stack }) => {
        delete (stack as Record<string, unknown>)["zitadel"];
      }),
    ).toEqual(["targets.compose.stacks.identity.zitadel"]);
  });

  it("refuses an unpinned image and an unknown key of the block", () => {
    const paths = pathsOf(({ stack }) => {
      stack.zitadel["image"] = "ghcr.io/zitadel/zitadel:latest";
      stack.zitadel["password"] = "x";
    });
    expect(paths).toHaveLength(2);
    expect(paths).toEqual(
      expect.arrayContaining([
        "targets.compose.stacks.identity.zitadel",
        "targets.compose.stacks.identity.zitadel.image",
      ]),
    );
  });

  it("refuses a database that is not a figentra-data resource of the runway", () => {
    expect(
      pathsOf(({ stack }) => {
        stack.zitadel["database"] = "missing-db";
      }),
    ).toEqual(["targets.compose.stacks.identity.zitadel.database"]);
    expect(
      pathsOf(({ root }) => {
        const resource = (root["resources"] as Record<string, Record<string, unknown>>)[
          "zitadel-db"
        ];
        if (resource !== undefined) resource["engine"] = "rds";
      }),
    ).toEqual(["targets.compose.stacks.identity.zitadel.database"]);
  });

  it("refuses an invalid data block at its resource path", () => {
    expect(
      pathsOf(({ data }) => {
        data["region"] = "mars";
      }),
    ).toEqual(["resources.zitadel-db.data.region"]);
  });

  it("refuses a database with no cluster for the stack's environment", () => {
    expect(
      pathsOf(({ data }) => {
        data["cluster"] = { production: "eu-main" };
      }),
    ).toEqual(["resources.zitadel-db.data.cluster"]);
  });

  it("refuses a migrator that cannot hold ZITADEL's pool, or that is disabled", () => {
    // The default migrator limit (5) is below the default pool (10).
    expect(
      pathsOf(({ data }) => {
        delete data["roles"];
      }),
    ).toEqual(["resources.zitadel-db.data.roles.migrator.connectionLimit"]);
    expect(
      pathsOf(({ data }) => {
        data["roles"] = { migrator: { connectionLimit: -1 } };
      }),
    ).toEqual([]);
    expect(
      pathsOf(({ data }) => {
        data["roles"] = { migrator: { enabled: false } };
      }),
    ).toEqual(["resources.zitadel-db.data.roles.migrator.enabled"]);
  });
});
