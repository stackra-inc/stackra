/**
 * Stackra file contract:
 * Purpose: unit tests of the vault stage (`deployVault` over `provisionVault` and `ensureGeneratedSecrets`, STA-3858)
 *          on the memory vault and store:
 *          - a runway without a `vault` section runs nothing;
 *          - a dry run on an empty vault lists the project, folders, identity and secrets as `would-create` and writes
 *            nothing; without the vault credentials a dry run lists the layout as not read and a real run refuses;
 *          - a real run creates the project (with a slug the vault accepts), folders, membership and secrets; a second
 *            run creates nothing (idempotent);
 *          - a value the vault already holds is never overwritten, and no line carries a value;
 *          - a platform secret is copied into its consumer with the owner's value; a missing consumer project is
 *            blocked and stops a real run;
 *          - a `from` secret is blocked until its owner made it, then copied;
 *          - Secrets Store copies are created under their store names with the vault's value, an existing store
 *            name is kept, and a real run without the store id refuses before it writes anything;
 *          - an unknown machine identity is refused;
 *          - an environment that selects the `secret` tenant-key driver gets its tenant root key ring
 *            (`r1:<32 bytes, base64url>`) made once in the vault and copied into the Secrets Store, never printed and
 *            never made again (ADR 0188, STA-3856);
 *          - STA-4008: a bound events signing key is made as an Ed25519 key pair, its public half stored beside it and
 *            printed (derived from the stored key when missing), the private key never printed; a secret declared in
 *            another project is made there (blocked when that project does not exist), with no runtime folders in a
 *            CI project, and its SHA-256 printed for `digest: sha256`; `--rotate` makes a held value anew and is
 *            refused, before any write, for an undeclared, make-once or store-bound name; `stackra deploy` skips a
 *            `deploy: false` section.
 * Boundary: test only; memory drivers and fixed randomness, nothing leaves the process.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0525 (amendments of 2026-12-09); ADR 0173; STA-3858; STA-4008.
 */
import { describe, expect, it } from "@stackra/testing";

import { SecretFormat } from "#core/enums/secret-format.enum";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { BILLING_RUNWAY, OS_RUNWAY } from "#core/functions/__tests__/fixtures/vault-runway.fixture";
import { ed25519PublicKeyOf } from "#core/functions/ed25519-public-key-of.function";
import { generateSecret } from "#core/functions/generate-secret.function";
import { parseRunway } from "#core/functions/parse-runway.function";
import { sha256Hex } from "#core/functions/sha256-hex.function";
import type { RootRunway } from "#core/types/root-runway.type";
import type { SecretGeneratorContext } from "#core/types/secret-generator-context.type";
import { MemorySecretsStoreDriver } from "#node/drivers/memory-secrets-store.driver";
import { MemoryVaultProvisionerDriver } from "#node/drivers/memory-vault-provisioner.driver";
import { deployVault } from "#node/functions/deploy-vault.function";

/** The vault credentials, by name only; the memory driver reads none of them. */
const CREDENTIALS = {
  INFISICAL_API_URL: "https://vault.example.test",
  INFISICAL_CLIENT_ID: "id",
  INFISICAL_CLIENT_SECRET: "secret",
};

/** The store id the billing member's variable holds. */
const STORE_ID = "0123456789abcdef0123456789abcdef";

/** A context whose every random byte is distinct per call, so values differ and can be told apart. */
function context(): SecretGeneratorContext {
  let next = 1;
  return {
    environment: "staging",
    project: "test",
    random: (bytes) => Uint8Array.from({ length: bytes }, () => next++ % 256),
    now: () => new Date("2026-12-09T00:00:00Z"),
  };
}

/** One world: a memory vault with the box identity, a memory store, and a runner of the stage. */
function world() {
  const vault = new MemoryVaultProvisionerDriver();
  vault.identities.add("tanel-build-runway");
  const store = new MemorySecretsStoreDriver();
  const lines: string[] = [];
  const env = { ...CREDENTIALS, BILLING_SECRETS_STORE_ID: STORE_ID };
  const stage = (
    runway: RootRunway,
    options: {
      dryRun?: boolean;
      env?: Record<string, string>;
      steps?: ("project" | "secrets")[];
    } = {},
  ) =>
    deployVault(
      {
        runway,
        environment: "staging",
        dryRun: options.dryRun ?? false,
        env: options.env ?? env,
        context: context(),
        log: (line) => lines.push(line),
        ...(options.steps === undefined ? {} : { steps: options.steps }),
      },
      () => ({ provisioner: vault, store, env: options.env ?? env }),
    );
  /** The stored value of a secret, read only for a comparison (it is never printed). */
  const valueOf = async (
    project: string,
    path: string,
    name: string,
  ): Promise<string | undefined> => {
    const found = await vault.findProject(project);
    let value: string | undefined;
    if (found !== undefined)
      await vault.pipeSecret(found, "staging", path, name, async (each) => {
        value = each;
      });
    return value;
  };
  return { vault, store, lines, stage, valueOf };
}

/** A product whose staging selects the `secret` tenant-key driver and whose Worker binds the root key ring. */
const RING_RUNWAY: RootRunway = parseRunway("root", {
  version: 3,
  project: "tenantco",
  environments: {
    staging: {
      defaults: {
        service: { config: { "tenancy.tenant_keys": { driver: "secret", store: "postgres" } } },
      },
    },
  },
  targets: {
    "cloudflare-workers": {
      members: {
        api: {
          path: "workers/api",
          smoke: [{ url: "https://api.example.test/health" }],
          service: {
            secretsStore: {
              storeId: "BILLING_SECRETS_STORE_ID",
              secrets: {
                STACKRA_TENANT_ROOT_KEYS: "tenantco_{environment}_stackra_tenant_root_keys",
              },
            },
          },
        },
      },
    },
  },
  vault: { identities: [{ name: "tanel-build-runway" }] },
});

describe("deployVault", () => {
  it("runs nothing for a runway without a vault section", async () => {
    const { stage, vault } = world();
    const report = await stage(
      parseRunway("root", { version: 3, project: "acme", environments: {} }),
    );
    expect(report).toEqual({ changes: [] });
    expect(vault.calls).toEqual([]);
  });

  it("lists everything as would-create on a dry run against an empty vault, writing nothing", async () => {
    const { stage, vault, store, lines } = world();
    const report = await stage(OS_RUNWAY, { dryRun: true });
    expect(vault.calls).toEqual([]);
    expect(store.calls).toEqual([]);
    expect(report.stop).toBe(undefined);
    expect(
      report.changes.every(
        (change) => change.status === "would-create" || change.status === "blocked",
      ),
    ).toBe(true);
    expect(lines).toContain("  project os: would-create (slug os-vault)");
    expect(lines).toContain("  folder os/staging:/runtime/platform: would-create");
    expect(lines).toContain("  identity tanel-build-runway as member on os: would-create");
    expect(lines).toContain(
      "  secret os/staging:/runtime/platform/IDENTITY_LOGIN_DIRECTORY_KEY: would-create (HMAC-SHA-256 key, 32 random bytes, base64url)",
    );
  });

  it("refuses a real run without the vault credentials, and lists the layout as not read on a dry run", async () => {
    const { stage, vault } = world();
    await expect(stage(OS_RUNWAY, { env: {} })).rejects.toThrow(
      "INFISICAL_API_URL, INFISICAL_CLIENT_ID, INFISICAL_CLIENT_SECRET not set in this job",
    );
    const dry = await stage(OS_RUNWAY, { env: {}, dryRun: true });
    expect(dry.unread).toContain("INFISICAL_API_URL");
    expect(dry.changes.every((change) => change.detail === "not read")).toBe(true);
    expect(vault.calls).toEqual([]);
  });

  it("provisions the project, folders, membership and secrets, and a second run changes nothing", async () => {
    const { stage, vault, lines } = world();
    await stage(OS_RUNWAY);
    expect(vault.calls).toContain("create project os (slug os-vault)");
    expect(vault.folderPaths("os", "staging")).toEqual([
      "/runtime",
      "/runtime/data",
      "/runtime/deploy",
      "/runtime/platform",
      "/runtime/zitadel",
    ]);
    expect(vault.rolesOf("os", "tanel-build-runway")).toEqual(["member"]);
    expect(vault.secretKeys("os")).toEqual([
      "staging:/runtime/platform/IDENTITY_LOGIN_DIRECTORY_KEY",
      "staging:/runtime/platform/STACKRA_EDGE_SIGNING_KEYS",
      "staging:/runtime/zitadel/ZITADEL_MASTERKEY",
    ]);
    const made = vault.calls.length;
    lines.length = 0;
    const again = await stage(OS_RUNWAY);
    expect(vault.calls).toHaveLength(made);
    expect(again.changes.filter((change) => change.status === "created")).toEqual([]);
  });

  it("never overwrites a value the vault holds, and prints no value", async () => {
    const { stage, vault, lines, valueOf } = world();
    const billing = vault.addProject("billing");
    vault.seedSecret(
      billing,
      "staging",
      "/runtime",
      "STACKRA_VISITOR_SIGNING_KEY",
      "set-by-the-owner",
    );
    await stage(BILLING_RUNWAY, { steps: ["project"] });
    await stage(BILLING_RUNWAY, { steps: ["secrets"] });
    expect(await valueOf("billing", "/runtime", "STACKRA_VISITOR_SIGNING_KEY")).toBe(
      "set-by-the-owner",
    );
    expect(lines).toContain(
      "  secret billing/staging:/runtime/STACKRA_VISITOR_SIGNING_KEY: exists",
    );
    expect(await valueOf("billing", "/runtime", "STACKRA_ENVIRONMENT")).toBe("staging");
    const values = await Promise.all(
      ["STACKRA_VISITOR_SIGNING_KEY", "STACKRA_VISITOR_SIGNING_KEY_PREVIOUS"].map((name) =>
        valueOf("billing", "/runtime", name),
      ),
    );
    for (const value of values) for (const line of lines) expect(line).not.toContain(value);
  });

  it("makes the tenant root key ring once, copies it into the Secrets Store, and never prints or remakes it", async () => {
    const { stage, vault, store, lines, valueOf } = world();
    await stage(RING_RUNWAY);
    const ring = await valueOf("tenantco", "/runtime", "STACKRA_TENANT_ROOT_KEYS");
    // The form @stackra/tenancy's parseTenantRootKeys reads: one version, 32 bytes of base64url.
    expect(ring).toMatch(/^r1:[A-Za-z0-9_-]{43}$/);
    expect([...(store.secrets.get(STORE_ID) ?? [])]).toContain(
      "tenantco_staging_stackra_tenant_root_keys",
    );
    for (const line of lines) expect(line).not.toContain(ring);
    const made = vault.calls.length;
    await stage(RING_RUNWAY);
    expect(vault.calls).toHaveLength(made);
    expect(await valueOf("tenantco", "/runtime", "STACKRA_TENANT_ROOT_KEYS")).toBe(ring);
  });

  it("copies a platform secret into its consumer with the owner's value", async () => {
    const { stage, vault, valueOf } = world();
    vault.addProject("billing");
    await stage(OS_RUNWAY);
    const owner = await valueOf("os", "/runtime/platform", "IDENTITY_LOGIN_DIRECTORY_KEY");
    expect(owner).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(await valueOf("billing", "/runtime", "IDENTITY_LOGIN_DIRECTORY_KEY")).toBe(owner);
    expect(
      (await valueOf("billing", "/runtime", "STACKRA_EDGE_SIGNING_KEYS"))?.split(","),
    ).toHaveLength(2);
  });

  it("blocks a copy into a consumer project that does not exist yet, and stops a real run", async () => {
    const { stage } = world();
    const report = await stage(OS_RUNWAY);
    expect(
      report.changes.filter((change) => change.status === "blocked").map((change) => change.target),
    ).toEqual([
      "billing/staging:/runtime/IDENTITY_LOGIN_DIRECTORY_KEY",
      "billing/staging:/runtime/STACKRA_EDGE_SIGNING_KEYS",
    ]);
    expect(report.stop).toContain("2 secret copy(ies) blocked");
  });

  it("blocks a from secret until its owner made it, then copies it", async () => {
    const { stage, valueOf } = world();
    const first = await stage(BILLING_RUNWAY);
    const blocked = first.changes.find(
      (change) => change.status === "blocked" && change.kind === "copy",
    );
    expect(blocked?.detail).toContain("project os does not exist yet");
    expect(first.stop).toBeDefined();
    await stage(OS_RUNWAY);
    const second = await stage(BILLING_RUNWAY);
    expect(second.stop).toBe(undefined);
    expect(await valueOf("billing", "/runtime", "IDENTITY_LOGIN_DIRECTORY_KEY")).toBe(
      await valueOf("os", "/runtime/platform", "IDENTITY_LOGIN_DIRECTORY_KEY"),
    );
  });

  it("fills the Secrets Store under each store name with the vault's value, keeping a name it holds", async () => {
    const { stage, store, valueOf } = world();
    await stage(OS_RUNWAY);
    await store.create(STORE_ID, "billing_staging_identity_login_directory_key", "set-by-hand");
    await stage(BILLING_RUNWAY);
    expect(store.calls).toEqual([
      `${STORE_ID}/billing_staging_identity_login_directory_key`,
      `${STORE_ID}/billing_staging_stackra_visitor_signing_key`,
    ]);
    expect(
      store.sameValue(STORE_ID, "billing_staging_identity_login_directory_key", "set-by-hand"),
    ).toBe(true);
    const own = await valueOf("billing", "/runtime", "STACKRA_VISITOR_SIGNING_KEY");
    expect(
      store.sameValue(STORE_ID, "billing_staging_stackra_visitor_signing_key", own ?? ""),
    ).toBe(true);
  });

  it("refuses a real run that needs the store without its id, before writing anything", async () => {
    const { stage, vault, store } = world();
    await stage(BILLING_RUNWAY, { steps: ["project"] });
    const before = vault.calls.length;
    await expect(stage(BILLING_RUNWAY, { steps: ["secrets"], env: CREDENTIALS })).rejects.toThrow(
      "the Secrets Store copies need BILLING_SECRETS_STORE_ID",
    );
    expect(vault.calls).toHaveLength(before);
    expect(store.calls).toEqual([]);
  });

  it("refuses a machine identity the organisation lacks", async () => {
    const { stage, vault } = world();
    vault.identities.clear();
    await expect(stage(OS_RUNWAY, { steps: ["project"] })).rejects.toThrow(RunwayUnresolvedError);
  });
});

/** A product whose Worker binds the events signing key, which its vault section does not declare. */
const EVENTS_RUNWAY: RootRunway = parseRunway("root", {
  version: 3,
  project: "tenantco",
  environments: { staging: {} },
  targets: {
    "cloudflare-workers": {
      members: {
        api: {
          path: "workers/api",
          smoke: [{ url: "https://api.example.test/health" }],
          service: {
            secretsStore: {
              storeId: "BILLING_SECRETS_STORE_ID",
              secrets: {
                STACKRA_EVENTS_SIGNING_KEY: "tenantco_{environment}_stackra_events_signing_key",
              },
            },
          },
        },
      },
    },
  },
  vault: { identities: [{ name: "tanel-build-runway" }] },
});

/** Core's turbo cache pairs, on staging for the test: one pair in ci-build, one in ci-production. */
const TURBO_RUNWAY: RootRunway = parseRunway("root", {
  version: 3,
  project: "stackra",
  environments: { staging: {} },
  vault: {
    project: "ci-build",
    runtimeFolders: false,
    deploy: false,
    secrets: {
      TURBO_TOKEN: { generate: "random-32", path: "/ci/turbo", digest: "sha256" },
      TURBO_REMOTE_CACHE_SIGNATURE_KEY: { generate: "random-32", path: "/ci/turbo" },
      TURBO_TOKEN_TRUSTED: {
        name: "TURBO_TOKEN",
        project: "ci-production",
        generate: "random-32",
        path: "/ci/turbo",
        digest: "sha256",
      },
      TURBO_TEAM_TRUSTED: {
        name: "TURBO_TEAM",
        project: "ci-production",
        generate: "literal",
        value: "stackra",
        path: "/ci/turbo",
      },
    },
  },
});

/** Runs the stage on `runway` with the world's drivers and extra options. */
const run = (
  w: ReturnType<typeof world>,
  runway: RootRunway,
  extra: { rotate?: string[]; deploy?: boolean; dryRun?: boolean } = {},
) =>
  deployVault(
    {
      runway,
      environment: "staging",
      dryRun: extra.dryRun ?? false,
      env: { ...CREDENTIALS, BILLING_SECRETS_STORE_ID: STORE_ID },
      context: context(),
      log: (line) => w.lines.push(line),
      ...(extra.rotate === undefined ? {} : { rotate: extra.rotate }),
      ...(extra.deploy === undefined ? {} : { deploy: extra.deploy }),
    },
    () => ({
      provisioner: w.vault,
      store: w.store,
      env: { ...CREDENTIALS, BILLING_SECRETS_STORE_ID: STORE_ID },
    }),
  );

describe("deployVault, key pairs, digests, CI projects and rotation (STA-4008)", () => {
  it("makes the bound events signing key as a key pair and prints only its public half", async () => {
    const w = world();
    await run(w, EVENTS_RUNWAY);
    expect(w.vault.secretKeys("tenantco")).toEqual([
      "staging:/runtime/STACKRA_EVENTS_SIGNING_KEY",
      "staging:/runtime/STACKRA_EVENTS_SIGNING_KEY_PUBLIC_KEY",
    ]);
    const secret = (await w.valueOf("tenantco", "/runtime", "STACKRA_EVENTS_SIGNING_KEY")) ?? "";
    const publicKey = await ed25519PublicKeyOf(secret);
    expect(await w.valueOf("tenantco", "/runtime", "STACKRA_EVENTS_SIGNING_KEY_PUBLIC_KEY")).toBe(
      publicKey,
    );
    expect(w.lines).toContain(
      `  public-key tenantco/staging:/runtime/STACKRA_EVENTS_SIGNING_KEY_PUBLIC_KEY: created (publish in the producer's events.keys: { id: tenantco-staging-202612, publicKey: ${publicKey} })`,
    );
    expect(w.lines.some((line) => line.includes(secret))).toBe(false);
    // The Worker's binding holds the private key.
    expect(w.store.sameValue(STORE_ID, "tenantco_staging_stackra_events_signing_key", secret)).toBe(
      true,
    );
    // A second run keeps both halves and prints the same public half again.
    w.lines.length = 0;
    await run(w, EVENTS_RUNWAY);
    expect(await w.valueOf("tenantco", "/runtime", "STACKRA_EVENTS_SIGNING_KEY")).toBe(secret);
    expect(
      w.lines.some((line) => line.includes(`exists (publish`) && line.includes(publicKey)),
    ).toBe(true);
  });

  it("derives a missing public half from a stored private key", async () => {
    const w = world();
    const project = w.vault.addProject("tenantco");
    const made = await generateSecret(
      {
        name: "STACKRA_EVENTS_SIGNING_KEY",
        location: { project: "tenantco", environment: "staging", path: "/runtime" },
        generate: SecretFormat.Ed25519KeyPair,
        scope: "product",
        consumers: [],
      },
      context(),
    );
    w.vault.seedSecret(project, "staging", "/runtime", "STACKRA_EVENTS_SIGNING_KEY", made.value);
    await run(w, EVENTS_RUNWAY);
    expect(await w.valueOf("tenantco", "/runtime", "STACKRA_EVENTS_SIGNING_KEY_PUBLIC_KEY")).toBe(
      made.publicKey,
    );
  });

  it("makes a secret in another project and prints each token's SHA-256, never its value", async () => {
    const w = world();
    w.vault.addProject("ci-build");
    w.vault.addProject("ci-production");
    await run(w, TURBO_RUNWAY);
    expect(w.vault.secretKeys("ci-build")).toEqual([
      "staging:/ci/turbo/TURBO_REMOTE_CACHE_SIGNATURE_KEY",
      "staging:/ci/turbo/TURBO_TOKEN",
    ]);
    expect(w.vault.secretKeys("ci-production")).toEqual([
      "staging:/ci/turbo/TURBO_TEAM",
      "staging:/ci/turbo/TURBO_TOKEN",
    ]);
    // No runtime folders in a CI project.
    expect(w.vault.folderPaths("ci-build", "staging")).toEqual(["/ci", "/ci/turbo"]);
    for (const project of ["ci-build", "ci-production"]) {
      const token = (await w.valueOf(project, "/ci/turbo", "TURBO_TOKEN")) ?? "";
      expect(w.lines).toContain(
        `  digest ${project}/staging:/ci/turbo/TURBO_TOKEN: read (sha256 ${await sha256Hex(token)})`,
      );
      expect(w.lines.some((line) => line.includes(token))).toBe(false);
    }
    expect(await w.valueOf("ci-build", "/ci/turbo", "TURBO_TOKEN")).not.toBe(
      await w.valueOf("ci-production", "/ci/turbo", "TURBO_TOKEN"),
    );
  });

  it("blocks a secret whose other project does not exist", async () => {
    const w = world();
    w.vault.addProject("ci-build");
    const report = await run(w, TURBO_RUNWAY);
    expect(w.lines).toContain(
      "  secret ci-production/staging:/ci/turbo/TURBO_TOKEN: blocked (project ci-production does not exist; create it (or run runway vault ensure in its own runway) first)",
    );
    expect(report.stop).toMatch(/blocked/);
  });

  it("makes a held value anew only on --rotate, and prints the new digest", async () => {
    const w = world();
    const build = w.vault.addProject("ci-build");
    w.vault.addProject("ci-production");
    w.vault.seedSecret(build, "staging", "/ci/turbo", "TURBO_TOKEN", "the-old-shared-token");
    await run(w, TURBO_RUNWAY);
    expect(await w.valueOf("ci-build", "/ci/turbo", "TURBO_TOKEN")).toBe("the-old-shared-token");
    expect(w.lines).toContain(
      `  digest ci-build/staging:/ci/turbo/TURBO_TOKEN: read (sha256 ${await sha256Hex("the-old-shared-token")})`,
    );
    w.lines.length = 0;
    await run(w, TURBO_RUNWAY, { rotate: ["TURBO_TOKEN"] });
    const fresh = (await w.valueOf("ci-build", "/ci/turbo", "TURBO_TOKEN")) ?? "";
    expect(fresh).not.toBe("the-old-shared-token");
    expect(fresh).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(w.lines).toContain(
      "  secret ci-build/staging:/ci/turbo/TURBO_TOKEN: replaced (32 random bytes, base64url)",
    );
    expect(w.lines).toContain(
      `  digest ci-build/staging:/ci/turbo/TURBO_TOKEN: read (sha256 ${await sha256Hex(fresh)})`,
    );
    expect(w.vault.calls).toContain("replace secret ci-build/staging:/ci/turbo/TURBO_TOKEN");
  });

  it("refuses --rotate for an undeclared, make-once or store-bound name before writing anything", async () => {
    const w = world();
    w.vault.addProject("ci-build");
    await expect(run(w, TURBO_RUNWAY, { rotate: ["NOPE"] })).rejects.toThrow(
      "--rotate NOPE is refused: NOPE is not declared for staging",
    );
    await expect(run(w, TURBO_RUNWAY, { rotate: ["TURBO_TEAM"] })).rejects.toThrow(
      "a literal value is made once",
    );
    await expect(run(w, EVENTS_RUNWAY, { rotate: ["STACKRA_EVENTS_SIGNING_KEY"] })).rejects.toThrow(
      "its copies (consumers or the Secrets Store) would keep the old value",
    );
    expect(w.vault.calls.filter((call) => call.startsWith("create secret"))).toEqual([]);
  });

  it("skips a deploy: false section when stackra deploy runs the stage", async () => {
    const w = world();
    const report = await run(w, TURBO_RUNWAY, { deploy: true });
    expect(report).toEqual({ changes: [] });
    expect(w.vault.calls).toEqual([]);
    expect(w.lines[0]).toMatch(/skipped \(vault.deploy: false/);
  });
});
