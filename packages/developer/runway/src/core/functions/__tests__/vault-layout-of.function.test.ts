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
 *          `rootKeysSecret`) or a member binds it, and an explicit declaration is kept as written.
 *          The schema refuses an entry with both sources or neither, an option its format does not read, a value on
 *          a non-literal, consumers off `scope: platform`, and a short slug.
 *          STA-4008: a bound framework name (`FRAMEWORK_SECRETS`) is declared in its reader's format unless declared,
 *          an issued one never is, and a contradicting declaration is refused; an entry's `name` and `project` place
 *          it in another project's folder; `runtimeFolders: false` drops the default folders; two entries may not
 *          write one name into one folder; `prefix`, `digest` and `project` are refused where they do not apply.
 * Boundary: test only; pure functions over parsed runways, nothing is read or written.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0525 (amendments of 2026-12-09); STA-3858; STA-4008.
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
    expect(declared?.secrets.map((spec) => [spec.name, spec.generate])).toEqual([
      ["STACKRA_TENANT_ROOT_KEYS", "random-32"],
    ]);
  });
});

/** A root whose Worker member `api` binds `names` through the Secrets Store, with `secrets` declared. */
const binding = (names: readonly string[], secrets: Record<string, unknown> = {}) =>
  rootWith(
    { secrets },
    {
      targets: {
        "cloudflare-workers": {
          members: {
            api: {
              path: "workers/api",
              smoke: [{ url: "https://api.example.test/health" }],
              service: {
                secretsStore: {
                  storeId: "API_SECRETS_STORE_ID",
                  secrets: Object.fromEntries(
                    names.map((name) => [name, `acme_{environment}_${name.toLowerCase()}`]),
                  ),
                },
              },
            },
          },
        },
      },
    },
  );

/** The schema's messages for `secrets.<name>` = `entry`, empty when it is accepted. */
const refused = (name: string, entry: unknown): string => {
  try {
    rootWith({ secrets: { [name]: entry } });
  } catch (error) {
    if (error instanceof RunwayInvalidError)
      return error.issues.map((issue) => issue.message).join(" | ");
    throw error;
  }
  return "";
};

describe("vaultLayoutOf, framework names and CI projects (STA-4008)", () => {
  it("declares each bound framework name in the format its reader expects", () => {
    const layout = vaultLayoutOf(
      binding([
        "STACKRA_EVENTS_SIGNING_KEY",
        "STACKRA_MARKET_PACKS_SOURCE",
        "STACKRA_ACCESS_LOG_SINK",
        "ACCESS_LOG_EXPORT_TOKEN",
        "STACKRA_COMMAND_AUDIT_SCOPE",
        "ZITADEL_CLAIMS_SIGNING_KEY",
        "SOME_PRODUCT_KEY",
      ]),
      "staging",
    );
    const byName = Object.fromEntries((layout?.secrets ?? []).map((spec) => [spec.name, spec]));
    expect(byName["STACKRA_EVENTS_SIGNING_KEY"]?.generate).toBe("ed25519-key-pair");
    expect(byName["STACKRA_MARKET_PACKS_SOURCE"]).toMatchObject({
      generate: "literal",
      value: "store",
    });
    expect(byName["STACKRA_ACCESS_LOG_SINK"]).toMatchObject({
      generate: "literal",
      value: "postgres",
    });
    expect(byName["ACCESS_LOG_EXPORT_TOKEN"]?.generate).toBe("random-32");
    expect(byName["STACKRA_COMMAND_AUDIT_SCOPE"]).toMatchObject({
      generate: "public-id",
      prefix: "scp",
    });
    // Issued by runway identity apply, and a product's own name: neither is invented here.
    expect(byName["ZITADEL_CLAIMS_SIGNING_KEY"]).toBeUndefined();
    expect(byName["SOME_PRODUCT_KEY"]).toBeUndefined();
    // Each declared one is copied into the store under its binding.
    expect(layout?.stores.map((copy) => copy.secret)).toEqual([
      "ACCESS_LOG_EXPORT_TOKEN",
      "STACKRA_ACCESS_LOG_SINK",
      "STACKRA_COMMAND_AUDIT_SCOPE",
      "STACKRA_EVENTS_SIGNING_KEY",
      "STACKRA_MARKET_PACKS_SOURCE",
    ]);
  });

  it("keeps a product's own declaration of a framework name as written", () => {
    const layout = vaultLayoutOf(
      binding(["STACKRA_MARKET_PACKS_SOURCE"], {
        STACKRA_MARKET_PACKS_SOURCE: { generate: "literal", value: "bundled" },
      }),
      "staging",
    );
    expect(layout?.secrets.filter((spec) => spec.name === "STACKRA_MARKET_PACKS_SOURCE")).toEqual([
      expect.objectContaining({ value: "bundled" }),
    ]);
  });

  it("refuses a declaration that contradicts the framework reader", () => {
    expect(refused("STACKRA_EVENTS_SIGNING_KEY", { generate: "hmac-key" })).toMatch(
      /declare generate: ed25519-key-pair/,
    );
    expect(refused("STACKRA_ACCESS_LOG_SINK", { generate: "literal", value: "memory" })).toMatch(
      /takes one of postgres, outbox/,
    );
    expect(refused("ZITADEL_CLAIMS_SIGNING_KEY", { generate: "hmac-key" })).toMatch(
      /issued by runway identity apply/,
    );
    // A renamed entry is checked by the vault name it writes.
    expect(
      refused("EVENTS_KEY", { name: "STACKRA_EVENTS_SIGNING_KEY", generate: "random-32" }),
    ).toMatch(/ed25519-key-pair/);
    expect(refused("STACKRA_COMMAND_AUDIT_SCOPE", { generate: "public-id", prefix: "scp" })).toBe(
      "",
    );
  });

  it("refuses the public-id, digest and project options where they do not apply", () => {
    expect(refusal({ generate: "public-id" })).toMatch(/needs its prefix/);
    expect(refusal({ generate: "hmac-key", prefix: "scp" })).toMatch(/public-id only/);
    expect(refusal({ generate: "ed25519-key-pair", digest: "sha256" })).toMatch(/public half/);
    expect(refusal({ from: { project: "os" }, project: "ci-build" })).toMatch(/Only a secret/);
    expect(refusal({ generate: "random-32", digest: "sha256", project: "ci-production" })).toBe("");
  });

  it("refuses two entries that write one vault name into one folder", () => {
    expect(() =>
      rootWith({
        secrets: {
          TURBO_TOKEN: { generate: "random-32", path: "/ci/turbo" },
          TURBO_TOKEN_AGAIN: { name: "TURBO_TOKEN", generate: "random-32", path: "/ci/turbo" },
        },
      }),
    ).toThrow(/writes the same vault name and folder as TURBO_TOKEN/);
  });

  it("writes an entry's own name into another project, with no runtime folders for a CI project", () => {
    const layout = vaultLayoutOf(
      parseRunway("root", {
        version: 3,
        project: "stackra",
        environments: { production: {} },
        vault: {
          project: "ci-build",
          runtimeFolders: false,
          deploy: false,
          secrets: {
            TURBO_TOKEN: { generate: "random-32", path: "/ci/turbo", digest: "sha256" },
            TURBO_TOKEN_TRUSTED: {
              name: "TURBO_TOKEN",
              project: "ci-production",
              generate: "random-32",
              path: "/ci/turbo",
              digest: "sha256",
            },
          },
        },
      }),
      "production",
    );
    expect(layout?.folders).toEqual(["/ci", "/ci/turbo"]);
    expect(layout?.secrets.map((spec) => [spec.name, spec.location, spec.digest])).toEqual([
      ["TURBO_TOKEN", { project: "ci-build", environment: "prod", path: "/ci/turbo" }, "sha256"],
      [
        "TURBO_TOKEN",
        { project: "ci-production", environment: "prod", path: "/ci/turbo" },
        "sha256",
      ],
    ]);
  });
});
