/**
 * Stackra file contract:
 * Purpose: unit tests of `vaultLayoutOf` and the root runway's `vault` section (STA-3858): no section means no layout;
 *          the project comes from `vault.project`, the product key, then the runway project, with slugs the vault
 *          accepts (`os` becomes `os-vault`); `production` maps to the vault's `prod`; the folders are the defaults,
 *          each Worker member's, each Figentra Data migrator folder of this project, the declared ones and each
 *          secret's, parents first and each once; identities default to `member`; a secret limited to some
 *          environments is left out elsewhere; consumers and `from` sources resolve in the same vault environment;
 *          the store copies are only the declared secrets a Worker member binds, under their rendered store names.
 *          The tenant root key ring is declared when an environment selects the `secret` tenant-key driver (renamed by
 *          `rootKeysSecret`) or a member binds it, and an explicit declaration is kept as written. The visitor
 *          signing key and its rotation slot are added unless declared (STA-3968).
 *          The schema refuses an entry with both sources or neither, an option its format does not read, a value on
 *          a non-literal, consumers off `scope: platform`, and a short slug.
 * Boundary: test only; pure functions over parsed runways, nothing is read or written.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0525 (amendment of 2026-12-09); STA-3858.
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { PAY_MAIN_BLOCK } from "#core/functions/__tests__/fixtures/data-eu-main.fixture";
import { BILLING_RUNWAY, OS_RUNWAY } from "#core/functions/__tests__/fixtures/vault-runway.fixture";
import { parseRunway } from "#core/functions/parse-runway.function";
import { vaultLayoutOf } from "#core/functions/vault-layout-of.function";

/** A root runway with `vault` and optional extra top keys. */
const rootWith = (vault: unknown, extra: Record<string, unknown> = {}) =>
  parseRunway("root", {
    version: 3,
    project: "acme",
    environments: { staging: {} },
    vault,
    ...extra,
  });

/** A `figentra-data` resource of vault project `project`, placed per environment by `cluster`. */
const database = (project: string, cluster: Record<string, string>) => ({
  kind: "postgres",
  engine: "figentra-data",
  data: { ...PAY_MAIN_BLOCK, cluster, vault: { project, path: "/runtime/data/main-db" } },
});

/** The schema's messages for `secrets.KEY` = `entry`. */
const refusal = (entry: unknown, vault: Record<string, unknown> = {}): string => {
  try {
    rootWith({ ...vault, secrets: { KEY: entry } });
  } catch (error) {
    if (error instanceof RunwayInvalidError)
      return error.issues.map((issue) => issue.message).join(" | ");
    throw error;
  }
  return "";
};

/** Root top keys whose staging selects the tenant-key config `keys`. */
const keysConfig = (keys: Record<string, unknown>) => ({
  environments: { staging: { defaults: { service: { config: { "tenancy.tenant_keys": keys } } } } },
});

/** The root key ring specs of a layout. */
const ringOf = (layout: ReturnType<typeof vaultLayoutOf>) =>
  layout?.secrets.filter((spec) => spec.generate === "tenant-root-keys");

/** The visitor signing secrets of `layout` (STA-3968): name, format, folder and scope. */
const visitorOf = (layout: ReturnType<typeof vaultLayoutOf>) =>
  layout?.secrets
    .filter((spec) => spec.name.startsWith("STACKRA_VISITOR_SIGNING_KEY"))
    .map((spec) => [spec.name, spec.generate, spec.location.path, spec.scope]);

describe("vaultLayoutOf", () => {
  it("answers no layout for a runway without a vault section", () => {
    expect(
      vaultLayoutOf(
        parseRunway("root", { version: 3, project: "acme", environments: {} }),
        "staging",
      ),
    ).toBe(undefined);
  });

  it("names the project, its slugs and the vault environment", () => {
    const os = vaultLayoutOf(OS_RUNWAY, "production");
    expect(os).toMatchObject({
      project: "os",
      slugs: ["os-vault"],
      vaultEnvironment: "prod",
      environment: "production",
    });
    expect(vaultLayoutOf(BILLING_RUNWAY, "staging")).toMatchObject({
      project: "billing",
      slugs: ["billing", "billing-vault"],
      vaultEnvironment: "staging",
    });
    const own = vaultLayoutOf(
      rootWith({ project: "pay", slug: "figentra-pay", environments: { staging: "stage" } }),
      "staging",
    );
    expect(own).toMatchObject({
      project: "pay",
      slugs: ["figentra-pay", "pay-vault"],
      vaultEnvironment: "stage",
    });
  });

  it("lists the folders parents first, each once", () => {
    const layout = vaultLayoutOf(BILLING_RUNWAY, "staging");
    expect(layout?.folders).toEqual([
      "/runtime",
      "/runtime/billing",
      "/runtime/data",
      "/runtime/deploy",
      "/runtime/gateway",
    ]);
    expect(vaultLayoutOf(OS_RUNWAY, "staging")?.folders).toEqual([
      "/runtime",
      "/runtime/data",
      "/runtime/deploy",
      "/runtime/platform",
      "/runtime/zitadel",
    ]);
  });

  it("adds the migrator folder of each Figentra Data database of this project placed in the environment", () => {
    const root = rootWith(
      { project: "pay" },
      {
        resources: {
          "main-db": database("pay", { staging: "eu-staging" }),
          "other-db": database("someone-else", { staging: "eu-staging" }),
          "prod-db": database("pay", { production: "eu-main" }),
        },
      },
    );
    expect(vaultLayoutOf(root, "staging")?.folders).toContain("/runtime/data/main-db/migrator");
    expect(
      vaultLayoutOf(root, "staging")?.folders.filter((folder) => folder.endsWith("/migrator")),
    ).toEqual(["/runtime/data/main-db/migrator"]);
  });

  it("gives identities the member role unless one is named", () => {
    const layout = vaultLayoutOf(
      rootWith({ identities: [{ name: "box" }, { name: "reader", role: "viewer" }] }),
      "staging",
    );
    expect(layout?.identities).toEqual([
      { name: "box", role: "member" },
      { name: "reader", role: "viewer" },
    ]);
  });

  it("resolves each secret's folders and leaves out one limited to other environments", () => {
    const staging = vaultLayoutOf(OS_RUNWAY, "staging");
    expect(staging?.secrets.map((secret) => secret.name)).toEqual([
      "IDENTITY_LOGIN_DIRECTORY_KEY",
      "STACKRA_EDGE_SIGNING_KEYS",
      "STACKRA_VISITOR_SIGNING_KEY",
      "STACKRA_VISITOR_SIGNING_KEY_PREVIOUS",
      "ZITADEL_MASTERKEY",
    ]);
    expect(staging?.secrets[0]).toMatchObject({
      generate: "hmac-key",
      scope: "platform",
      location: { project: "os", environment: "staging", path: "/runtime/platform" },
      consumers: [{ project: "billing", environment: "staging", path: "/runtime" }],
    });
    expect(
      vaultLayoutOf(OS_RUNWAY, "production")?.secrets.map((secret) => secret.name),
    ).not.toContain("ZITADEL_MASTERKEY");
    const billing = vaultLayoutOf(BILLING_RUNWAY, "production");
    expect(
      billing?.secrets.find((secret) => secret.name === "IDENTITY_LOGIN_DIRECTORY_KEY"),
    ).toMatchObject({
      scope: "product",
      consumers: [],
      from: { project: "os", environment: "prod", path: "/runtime/platform" },
      location: { project: "billing", environment: "prod", path: "/runtime" },
    });
  });

  it("copies into the Secrets Store only the declared secrets a member binds, under the environment's store names", () => {
    expect(vaultLayoutOf(BILLING_RUNWAY, "staging")?.stores).toEqual([
      {
        member: "billing",
        secret: "IDENTITY_LOGIN_DIRECTORY_KEY",
        storeName: "billing_staging_identity_login_directory_key",
        storeIdVariable: "BILLING_SECRETS_STORE_ID",
      },
      {
        member: "billing",
        secret: "STACKRA_VISITOR_SIGNING_KEY",
        storeName: "billing_staging_stackra_visitor_signing_key",
        storeIdVariable: "BILLING_SECRETS_STORE_ID",
      },
    ]);
  });
});

describe("the vault section of the root runway", () => {
  it("takes exactly one source per secret", () => {
    expect(refusal({ path: "/runtime" })).toContain("Name exactly one source");
    expect(refusal({ generate: "hmac-key", from: { project: "os" } })).toContain(
      "Name exactly one source",
    );
    expect(refusal({ generate: "hmac-key" })).toBe("");
    expect(refusal({ from: { project: "os" } })).toBe("");
  });

  it("refuses an option its format does not read, and a value outside a literal", () => {
    expect(refusal({ generate: "password", bytes: 32 })).toContain("bytes is read by");
    expect(refusal({ generate: "hmac-key", length: 40 })).toContain(
      "length is read by password only",
    );
    expect(refusal({ generate: "hmac-key", count: 2 })).toContain("count is read by key-set only");
    expect(refusal({ generate: "literal" })).toContain("A literal needs its value");
    expect(refusal({ generate: "hmac-key", value: "x" })).toContain(
      "value is read by literal only",
    );
  });

  it("copies into consumers only from a platform secret, and never re-shares a copied one", () => {
    expect(refusal({ generate: "hmac-key", consumers: [{ project: "billing" }] })).toContain(
      "Only a scope: platform secret is copied into consumers",
    );
    expect(refusal({ from: { project: "os" }, scope: "platform" })).toContain(
      "not this product's to share",
    );
  });

  it("refuses a slug the vault would refuse and a folder path that is not absolute", () => {
    expect(refusal({ generate: "hmac-key" }, { slug: "os" })).toContain(
      "Expected a slug of 5 to 36",
    );
    expect(refusal({ generate: "hmac-key", path: "runtime/x" })).toContain(
      "Expected an absolute vault path",
    );
  });
  it("declares the tenant root key ring when the environment selects the secret tenant-key driver", () => {
    expect(
      ringOf(vaultLayoutOf(rootWith({}, keysConfig({ driver: "secret" })), "staging")),
    ).toEqual([
      expect.objectContaining({
        name: "STACKRA_TENANT_ROOT_KEYS",
        location: { project: "acme", environment: "staging", path: "/runtime" },
        scope: "product",
      }),
    ]);
    expect(
      ringOf(
        vaultLayoutOf(
          rootWith({}, keysConfig({ driver: "secret", rootKeysSecret: "ACME_ROOT_KEYS" })),
          "staging",
        ),
      )?.map((spec) => spec.name),
    ).toEqual(["ACME_ROOT_KEYS"]);
    expect(ringOf(vaultLayoutOf(rootWith({}, keysConfig({ driver: "kms" })), "staging"))).toEqual(
      [],
    );
    const declared = vaultLayoutOf(
      rootWith(
        { secrets: { STACKRA_TENANT_ROOT_KEYS: { generate: "random-32" } } },
        keysConfig({ driver: "secret" }),
      ),
      "staging",
    );
    expect(
      declared?.secrets
        .filter((spec) => spec.name === "STACKRA_TENANT_ROOT_KEYS")
        .map((spec) => [spec.name, spec.generate]),
    ).toEqual([["STACKRA_TENANT_ROOT_KEYS", "random-32"]]);
  });

  it("adds the visitor signing key and its rotation slot unless the section declares them (STA-3968)", () => {
    expect(visitorOf(vaultLayoutOf(rootWith({}), "staging"))).toEqual([
      ["STACKRA_VISITOR_SIGNING_KEY", "hmac-key", "/runtime", "product"],
      ["STACKRA_VISITOR_SIGNING_KEY_PREVIOUS", "rotation-slot", "/runtime", "product"],
    ]);
    // a declaration is kept as written, and one limited to other environments is not added back
    const declared = rootWith({
      secrets: {
        STACKRA_VISITOR_SIGNING_KEY: {
          generate: "hmac-key",
          path: "/runtime/web",
          environments: ["production"],
        },
      },
    });
    expect(visitorOf(vaultLayoutOf(declared, "staging"))).toEqual([
      ["STACKRA_VISITOR_SIGNING_KEY_PREVIOUS", "rotation-slot", "/runtime", "product"],
    ]);
  });
});
