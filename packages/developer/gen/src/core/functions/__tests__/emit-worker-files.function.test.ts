/**
 * Stackra file contract:
 * Purpose: unit tests of `emitWorkerFiles` and of its place in `generateMember`: a Workers service gets the Workers
 *          wiring, boot, the entity functions' stand-in and types of a Hyperdrive boot (STA-3765), route table, facts
 *          and entry; a service with no Workers target gets none; a port whose production driver a Worker cannot load
 *          refuses with `worker_driver_not_loadable` and no file; a service with encrypted fields gens clean on Workers
 *          once each Workers environment selects the `secret` KeyProvider and its root key is in the Secrets Store
 *          (ADR 0188 amendment of 2026-12-08), and is refused, with no file, when an environment leaves the driver unset,
 *          selects `kms`, or lacks the root key; and the snapshot
 *          the engine target keeps: `generateMember` on the commerce service writes exactly the same engine files, byte
 *          for byte, with or without a Workers target, the Workers target adding only its own paths.
 * Boundary: test only; the queue and scheduler lanes' planners are mocked (empty for commerce, the fixture's rows for
 *           notes).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 1 and 5: the engine output unchanged).
 */
import type { StackraManifest } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { COMMERCE_IR } from "#core/__tests__/fixtures/commerce-ir.fixture";
import { WORKER_NOTES_IR } from "#core/__tests__/fixtures/worker-notes-ir.fixture";
import { workerNotesWithEncryptedFields } from "#core/__tests__/fixtures/worker-tenant-keys.fixture";
import { WORKER_FILES } from "#core/constants/worker-files.constant";
import { emitWorkerFiles } from "#core/functions/emit-worker-files.function";
import { generateMember } from "#core/functions/generate-member.function";

vi.mock("#core/functions/worker-queues-of.function", () => ({ workerQueuesOf: () => [] }));
vi.mock("#core/functions/worker-crons-of.function", () => ({ workerCronsOf: () => [] }));

const MANIFEST = { member: "notes", actions: [] } as unknown as StackraManifest;

/** Each finding as `<code> <subject>`, sorted, so a test does not depend on the order of the ports. */
const pairs = (errors: readonly { code: string; subject: string }[]): string[] =>
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts the array map built here; toSorted is ES2023 and the base lib is ES2022
  errors.map((error) => `${error.code} ${error.subject}`).sort();

describe(emitWorkerFiles, () => {
  it("writes the Workers wiring, boot, facts and entry of a Workers service", () => {
    const { files, errors } = emitWorkerFiles(WORKER_NOTES_IR, MANIFEST);
    expect(errors).toEqual([]);
    expect(files.map((file) => file.path)).toEqual([
      WORKER_FILES.wiring,
      WORKER_FILES.boot,
      // the boot connects Hyperdrive, so the entity functions' stand-in and its types (STA-3765)
      WORKER_FILES.ormFunctions,
      WORKER_FILES.ormFunctionTypes,
      WORKER_FILES.facts,
      WORKER_FILES.entry,
    ]);
  });

  it("writes nothing for a service no environment sends to Workers", () => {
    const { workers: _workers, ...engineOnly } = WORKER_NOTES_IR;
    expect(emitWorkerFiles(engineOnly, MANIFEST)).toEqual({ files: [], errors: [] });
  });

  it("refuses, with no file, a port whose production driver a Worker cannot load", () => {
    // App's one `JsonWebKeys` driver is a server driver that does not declare it runs on workerd.
    const app = {
      package: "@stackra/app",
      manifest: {
        member: "app",
        package: "@stackra/app",
        version: "0.1.0",
        drivers: [
          {
            port: "JsonWebKeys",
            key: "app.JsonWebKeys",
            candidates: ["oidc"],
            classes: { oidc: { class: "OidcJsonWebKeysDriver", from: "@stackra/app/server" } },
          },
        ],
      },
    } as unknown as (typeof WORKER_NOTES_IR.dependencies)[number];
    const { files, errors } = emitWorkerFiles(
      { ...WORKER_NOTES_IR, dependencies: [...WORKER_NOTES_IR.dependencies, app] },
      MANIFEST,
    );
    expect(files).toEqual([]);
    expect(errors.map((error) => [error.code, error.subject])).toEqual([
      ["worker_driver_not_loadable", "app.JsonWebKeys"],
    ]);
  });
});

describe("emitWorkerFiles of a service with encrypted fields (STA-3671)", () => {
  const SECRET = { driver: "secret", store: "postgres" };

  it("gens clean with the secret KeyProvider and its root key in the Secrets Store", () => {
    const { files, errors } = emitWorkerFiles(
      workerNotesWithEncryptedFields(SECRET, ["STACKRA_TENANT_ROOT_KEYS"]),
      MANIFEST,
    );
    expect(errors).toEqual([]);
    const wiring = files.find((file) => file.path === WORKER_FILES.wiring)?.content ?? "";
    expect(wiring).toContain(
      '"secret": () => import("@stackra/tenancy/node").then((m) => m.SecretKeyProviderDriver),',
    );
    expect(wiring).toContain(
      '"postgres": () => import("@stackra/tenancy/node").then((m) => m.PostgresTenantDataKeyStoreDriver),',
    );
    expect(wiring).toContain("AesGcmFieldCipherDriver");
    expect(wiring).not.toContain("KmsKeyProviderDriver");
    expect(wiring).not.toContain("EphemeralKeyProviderDriver");
    // the root key reaches the Worker's boot env from the Secrets Store, and the facts list it so Runway binds it there
    const entry = files.find((file) => file.path === WORKER_FILES.entry)?.content ?? "";
    expect(entry).toContain(
      '{ name: "STACKRA_TENANT_ROOT_KEYS", binding: "STACKRA_TENANT_ROOT_KEYS" }',
    );
    const facts = JSON.parse(
      files.find((file) => file.path === WORKER_FILES.facts)?.content ?? "{}",
    ) as {
      secrets: string[];
    };
    expect(facts.secrets).toEqual(["NOTES_SIGNING_KEY", "STACKRA_TENANT_ROOT_KEYS"]);
  });

  it("reads the root key secret's name from the config when it renames it", () => {
    const { errors } = emitWorkerFiles(
      workerNotesWithEncryptedFields({ ...SECRET, rootKeysSecret: "ACME_ROOT_KEYS" }, [
        "ACME_ROOT_KEYS",
      ]),
      MANIFEST,
    );
    expect(errors).toEqual([]);
  });

  it("refuses, with no file, an environment that leaves the driver unset, selects kms, or lacks the root key", () => {
    const unset = emitWorkerFiles(workerNotesWithEncryptedFields(undefined, []), MANIFEST);
    expect(unset.files).toEqual([]);
    expect(pairs(unset.errors)).toEqual([
      "worker_driver_not_loadable contracts.KeyProvider",
      "worker_driver_not_loadable tenancy.TenantDataKeyStore",
    ]);
    const keys = unset.errors.find((error) => error.subject === "contracts.KeyProvider");
    expect(keys?.message).toContain(
      "is chosen by `tenancy.tenant_keys.driver`, which the Workers environments production, staging of runway.yaml leave unset",
    );
    expect(keys?.message).toContain(
      "On Cloudflare Workers KeyProvider runs on its `secret` driver only",
    );
    // the store's memory driver loads on Workers, so the message names the gap alone, not a driver it cannot load
    const store = unset.errors.find((error) => error.subject === "tenancy.TenantDataKeyStore");
    expect(store?.message).toContain(
      "leave unset, so the config's default would run. On Cloudflare Workers TenantDataKeyStore runs on its `postgres` driver only",
    );
    expect(store?.message).not.toContain("cannot load");
    const kms = emitWorkerFiles(
      workerNotesWithEncryptedFields({ driver: "kms", store: "postgres" }, []),
      MANIFEST,
    );
    expect(kms.files).toEqual([]);
    expect(pairs(kms.errors)).toEqual(["worker_driver_not_loadable contracts.KeyProvider"]);
    expect(kms.errors[0]?.message).toContain("`kms` (@stackra/tenancy/node)");
    expect(kms.errors[0]?.message).toContain("config of a Workers environment");
    // a per-isolate memory store is refused too: another isolate would mint keys of its own
    const memory = emitWorkerFiles(
      workerNotesWithEncryptedFields({ driver: "secret", store: "memory" }, [
        "STACKRA_TENANT_ROOT_KEYS",
      ]),
      MANIFEST,
    );
    expect(pairs(memory.errors)).toEqual(["worker_driver_not_loadable tenancy.TenantDataKeyStore"]);
    expect(memory.errors[0]?.message).toContain(
      "On Cloudflare Workers TenantDataKeyStore runs on its `postgres` driver only",
    );
    const missing = emitWorkerFiles(workerNotesWithEncryptedFields(SECRET, []), MANIFEST);
    expect(missing.files).toEqual([]);
    expect(missing.errors.map((error) => [error.code, error.subject])).toEqual([
      ["worker_secret_not_in_store", "contracts.KeyProvider"],
    ]);
    expect(missing.errors[0]?.message).toContain(
      "reads the secret STACKRA_TENANT_ROOT_KEYS, which the service's Secrets Store refs do not list",
    );
    expect(missing.errors[0]?.fix).toContain(
      "targets.cloudflare-workers.members.<member>.service.secretsStore.secrets",
    );
  });
});

describe("generateMember with and without a Workers target", () => {
  it("keeps every engine file byte for byte and adds only the Workers paths", () => {
    const engine = generateMember(COMMERCE_IR).files;
    const both = generateMember({ ...COMMERCE_IR, workers: WORKER_NOTES_IR.workers }).files;
    const workerPaths = new Set<string>(Object.values(WORKER_FILES));
    const engineOfBoth = both.filter((file) => !workerPaths.has(file.path));
    expect(engineOfBoth.map((file) => file.path)).toEqual(engine.map((file) => file.path));
    for (const [index, file] of engine.entries())
      expect(engineOfBoth[index]?.content, file.path).toBe(file.content);
    const added = both.filter((file) => workerPaths.has(file.path)).map((file) => file.path);
    expect(added).toContain(WORKER_FILES.entry);
    expect(added).toContain(WORKER_FILES.facts);
    expect(engine.some((file) => workerPaths.has(file.path))).toBe(false);
  });
});
